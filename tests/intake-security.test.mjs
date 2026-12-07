import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import * as esbuild from 'esbuild'

// worker/index.ts uses extensionless imports, so node:test cannot load it directly.
const root = fileURLToPath(new URL('..', import.meta.url))
const outdir = await mkdtemp(path.join(tmpdir(), 'ibamboo-intake-'))
const outfile = path.join(outdir, 'worker.mjs')
await esbuild.build({
  absWorkingDir: root,
  entryPoints: ['worker/index.ts'],
  bundle: true,
  format: 'esm',
  platform: 'neutral',
  target: 'es2022',
  outfile,
  logLevel: 'silent',
})
const worker = (await import(pathToFileURL(outfile).href)).default

const CAP = 32 * 1024
const env = {}

function quizRequest(ip, { method = 'POST', origin, body } = {}) {
  const headers = new Headers({ 'cf-connecting-ip': ip })
  if (origin) headers.set('origin', origin)
  if (body != null) headers.set('content-type', 'application/json')
  return new Request('https://ibamboo.com/api/quiz', { method, headers, body })
}

function bodyOfSize(bytes) {
  const prefix = '{"email":"reader@example.com","pad":"'
  const suffix = '"}'
  const pad = 'x'.repeat(bytes - prefix.length - suffix.length)
  const body = prefix + pad + suffix
  assert.equal(new TextEncoder().encode(body).byteLength, bytes)
  return body
}

test.after(async () => {
  await rm(outdir, { recursive: true, force: true })
})

test('quiz intake rejects a foreign origin and does not use wildcard CORS', async () => {
  const denied = await worker.fetch(
    quizRequest('203.0.113.10', {
      origin: 'https://evil.example',
      body: JSON.stringify({ email: 'reader@example.com' }),
    }),
    env,
  )
  assert.equal(denied.status, 403)
  assert.deepEqual(await denied.json(), { ok: false, error: 'Forbidden' })
  assert.equal(denied.headers.get('access-control-allow-origin'), null)

  const preflight = await worker.fetch(
    quizRequest('203.0.113.11', {
      method: 'OPTIONS',
      origin: 'https://evil.example',
    }),
    env,
  )
  assert.equal(preflight.status, 403)
  assert.equal(preflight.headers.get('access-control-allow-origin'), null)

  const allowed = await worker.fetch(
    quizRequest('203.0.113.12', {
      method: 'OPTIONS',
      origin: 'https://ibamboo.com',
    }),
    env,
  )
  assert.equal(allowed.status, 204)
  assert.equal(allowed.headers.get('access-control-allow-origin'), 'https://ibamboo.com')
  assert.equal(allowed.headers.get('x-content-type-options'), 'nosniff')
  const csp = allowed.headers.get('content-security-policy') || ''
  assert.match(csp, /script-src 'self' 'unsafe-inline' https:\/\/www\.googletagmanager\.com;/)
  assert.match(csp, /connect-src 'self' https:\/\/conbal\.us /)
})

test('quiz intake rejects a JSON body over 32KB', async () => {
  const res = await worker.fetch(
    quizRequest('203.0.113.20', {
      origin: 'https://ibamboo.com',
      body: bodyOfSize(CAP + 1),
    }),
    env,
  )
  assert.equal(res.status, 413)
  assert.deepEqual(await res.json(), { ok: false, error: 'Request too large.' })
  assert.equal(res.headers.get('access-control-allow-origin'), 'https://ibamboo.com')
})

test('quiz honeypot field website returns a stored:false success', async () => {
  const res = await worker.fetch(
    quizRequest('203.0.113.30', {
      origin: 'https://ibamboo.com',
      body: JSON.stringify({
        email: 'reader@example.com',
        website: 'https://spam.example',
        marketingOptIn: true,
      }),
    }),
    env,
  )
  assert.equal(res.status, 200)
  assert.deepEqual(await res.json(), { ok: true, stored: false })
  assert.notEqual(res.headers.get('access-control-allow-origin'), '*')
})

test('quiz intake rate limits the 9th request per IP in a minute', async () => {
  const ip = '203.0.113.40'
  for (let n = 1; n <= 8; n += 1) {
    const res = await worker.fetch(
      quizRequest(ip, {
        origin: 'https://ibamboo.com',
        body: JSON.stringify({ email: 'reader@example.com', website: 'bot' }),
      }),
      env,
    )
    assert.equal(res.status, 200, `request ${n} should be allowed`)
    await res.body?.cancel()
  }
  const blocked = await worker.fetch(
    quizRequest(ip, {
      origin: 'https://ibamboo.com',
      body: JSON.stringify({ email: 'reader@example.com', website: 'bot' }),
    }),
    env,
  )
  assert.equal(blocked.status, 429)
  assert.deepEqual(await blocked.json(), {
    ok: false,
    error: 'Too many submissions. Please try again later.',
  })
})

test('quiz intake fails closed when GHL secrets are missing', async () => {
  const res = await worker.fetch(
    quizRequest('203.0.113.50', {
      origin: 'https://ibamboo.com',
      body: JSON.stringify({
        email: 'reader@example.com',
        marketingOptIn: true,
      }),
    }),
    env,
  )
  assert.equal(res.status, 503)
  const data = await res.json()
  assert.equal(data.ok, false)
  assert.equal(data.error, 'Submission could not be completed.')
  assert.equal(Object.hasOwn(data, 'contactId'), false)
  assert.doesNotMatch(JSON.stringify(data), /GHL|secret|stack|configured/i)
})
