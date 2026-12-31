#!/usr/bin/env node
/**
 * Generate public/merchant-feed.xml (RSS 2.0 + g: namespace) for
 * Google Merchant Center Free Listings, Bing Shopping & Pinterest Product Catalogs.
 */
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const SITE = 'https://ibamboo.com'

function xmlEsc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

const { products } = await import(pathToFileURL(join(ROOT, 'src/data/products.ts')).href)
let extra = []
try {
  const mod = await import(pathToFileURL(join(ROOT, 'src/data/products.bsr.generated.ts')).href)
  extra = mod.bsrProducts || mod.default || []
} catch {}

const seen = new Set()
const all = [...products, ...extra].filter((p) => {
  const key = p?.slug || p?.id
  if (!key || seen.has(key)) return false
  seen.add(key)
  return Boolean(p.name && (p.images?.[0] || p.image))
})

const items = all
  .map((p) => {
    const img = p.images?.[0] || p.image || ''
    const imgUrl = img.startsWith('http') ? img : `${SITE}${img.startsWith('/') ? '' : '/'}${img}`
    const price = Number(p.priceHint || p.price) > 0 ? `${Number(p.priceHint || p.price).toFixed(2)} USD` : '49.99 USD'
    const slug = p.slug || p.id
    return `    <item>
      <g:id>${xmlEsc(p.id || slug)}</g:id>
      <title>${xmlEsc(p.name)}</title>
      <description>${xmlEsc(p.description || p.tagline || p.name)}</description>
      <link>${SITE}/product/${xmlEsc(slug)}</link>
      <g:image_link>${xmlEsc(imgUrl)}</g:image_link>
      <g:availability>in_stock</g:availability>
      <g:condition>new</g:condition>
      <g:price>${xmlEsc(price)}</g:price>
      <g:brand>${xmlEsc(p.brand || 'iBamboo')}</g:brand>
      <g:product_type>${xmlEsc(p.collection || p.category || 'Bamboo Home & Kitchen')}</g:product_type>
    </item>`
  })
  .join('\n')

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
  <channel>
    <title>iBamboo — Curated Bamboo Home, Kitchen &amp; Eco Goods</title>
    <link>${SITE}/</link>
    <description>Curated sustainable bamboo home, kitchen, bath, and apparel essentials.</description>
${items}
  </channel>
</rss>
`

writeFileSync(join(ROOT, 'public/merchant-feed.xml'), xml, 'utf8')
console.log(`https://ibamboo.com: wrote public/merchant-feed.xml (${all.length} products)`)
