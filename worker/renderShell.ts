/**
 * SPA shell transforms: per-route head + crawler-visible body.
 * Kept separate from the Worker fetch handler so unit tests can import it.
 */

import { HOME_HERO_ALT } from '../src/lib/lcpHeroWrap.ts'

export type CrawlerBody = {
  h1: string
  paragraphs: string[]
  faq: { q: string; a: string }[]
  disclosure: string
  links?: { href: string; label: string }[]
}

export type RouteMeta = {
  title: string
  description: string
  canonical: string
  robots: string
  ogType: 'website' | 'product'
  jsonLd: Record<string, unknown>[] | null
  preloadImage?: string
  crawler?: CrawlerBody
}

/** Prerendered `/` document, or the empty SPA shell for every other HTML route. */
export function htmlShellAsset(pathname: string): '/' | '/spa-shell.html' {
  let path = pathname
  if (path.length > 1 && path.endsWith('/')) path = path.slice(0, -1)
  return path === '/' ? '/' : '/spa-shell.html'
}

export function escapeHtmlAttr(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

export function escapeHtmlText(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function setMetaContent(
  html: string,
  attr: 'name' | 'property',
  key: string,
  value: string,
): string {
  const re = new RegExp(`(<meta\\s+${attr}="${key}"\\s+content=")[^"]*(")`)
  return html.replace(re, `$1${escapeHtmlAttr(value)}$2`)
}

function jsonLdScript(data: unknown): string {
  const json = JSON.stringify(data).replace(/</g, '\\u003c')
  return `<script type="application/ld+json">${json}</script>`
}

/** iBamboo tokens for no-JS readers; visually hidden when html.js. */
const CRAWLER_HEAD = `<style>#aeo-main{font-family:"DM Sans",system-ui,sans-serif;color:#121a12;background:#f4f5f3;max-width:42rem;margin:0 auto;padding:24px 16px 40px;line-height:1.6}#aeo-main h1,#aeo-main h2,#aeo-main h3{font-family:"Cormorant Garamond",serif;font-weight:600;color:#121a12}#aeo-main p{color:#3a423c}html.js #aeo-main{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}</style><script>document.documentElement.classList.add('js')</script>`

const HOUSE_NAV_LINKS: readonly { href: string; label: string }[] = [
  { href: '/', label: 'iBamboo Home' },
  { href: '/shop', label: 'Shop Bamboo' },
  { href: '/gifts', label: 'Gift Guides' },
  { href: '/guides', label: 'Buyer Guides' },
  { href: '/quiz', label: 'Bamboo Vibe Check' },
  { href: '/why', label: 'Our Story' },
  { href: '/about', label: 'About iBamboo' },
]

function renderLinkNav(
  links: readonly { href: string; label: string }[],
  label: string,
): string {
  if (!links.length) return ''
  const items = links
    .map(
      (link) =>
        `<li><a href="${escapeHtmlAttr(link.href)}">${escapeHtmlText(link.label)}</a></li>`,
    )
    .join('')
  return `<nav aria-label="${escapeHtmlAttr(label)}"><ul>${items}</ul></nav>`
}

export function renderCrawlerArticle(crawler: CrawlerBody): string {
  const paras = crawler.paragraphs
    .map((p) => `<p>${escapeHtmlText(p)}</p>`)
    .join('')
  const faq =
    crawler.faq.length > 0
      ? `<section><h2>FAQ</h2>${crawler.faq
          .map(
            (item) =>
              `<h3>${escapeHtmlText(item.q)}</h3><p>${escapeHtmlText(item.a)}</p>`,
          )
          .join('')}</section>`
      : ''
  const directory =
    crawler.links && crawler.links.length > 0
      ? `<section><h2>Curated bamboo links</h2>${renderLinkNav(crawler.links, 'Curated collection links')}</section>`
      : ''
  const nav = renderLinkNav(HOUSE_NAV_LINKS, 'iBamboo site navigation')
  return `<article id="aeo-main"><h1>${escapeHtmlText(crawler.h1)}</h1>${paras}${faq}${directory}${nav}<p>${escapeHtmlText(crawler.disclosure)}</p></article>`
}

function injectCrawler(html: string, crawler: CrawlerBody): string {
  let out = html.includes('</head>')
    ? html.replace('</head>', `${CRAWLER_HEAD}</head>`)
    : html
  const article = renderCrawlerArticle(crawler)
  if (out.includes('<div id="root"')) {
    return out.replace('<div id="root"', `${article}<div id="root"`)
  }
  return out.replace('</body>', `${article}</body>`)
}

export function renderShell(
  html: string,
  meta: RouteMeta | null,
  ogImage: string,
  globalJsonLd: Record<string, unknown>[] = [],
): string {
  let out = html
  if (meta) {
    out = out.replace(
      /<title>[^<]*<\/title>/,
      `<title>${escapeHtmlText(meta.title)}</title>`,
    )
    out = setMetaContent(out, 'name', 'description', meta.description)
    out = setMetaContent(out, 'name', 'robots', meta.robots)
    out = out.replace(
      /(<link\s+rel="canonical"\s+href=")[^"]*(")/,
      `$1${escapeHtmlAttr(meta.canonical)}$2`,
    )
    out = setMetaContent(out, 'property', 'og:type', meta.ogType)
    out = setMetaContent(out, 'property', 'og:url', meta.canonical)
    out = setMetaContent(out, 'property', 'og:title', meta.title)
    out = setMetaContent(out, 'property', 'og:description', meta.description)
    out = setMetaContent(out, 'property', 'og:image', ogImage)
    out = setMetaContent(out, 'name', 'twitter:title', meta.title)
    out = setMetaContent(out, 'name', 'twitter:description', meta.description)
    out = setMetaContent(out, 'name', 'twitter:image', ogImage)
  } else {
    out = setMetaContent(out, 'name', 'robots', 'noindex,nofollow')
  }
  const schemas = [...globalJsonLd, ...(meta?.jsonLd ?? [])]
  const preloadType = meta?.preloadImage?.endsWith('.webp')
    ? ' type="image/webp"'
    : ''
  const preload = meta?.preloadImage
    ? `<link rel="preload" as="image" href="${escapeHtmlAttr(meta.preloadImage)}"${preloadType} fetchpriority="high">`
    : ''
  // Image preload first so it wins bandwidth over fonts/JS (SPA LCP).
  if (preload) {
    out = out.replace('<head>', `<head>${preload}`)
  }
  out = out.replace(
    '</head>',
    `${schemas.map(jsonLdScript).join('')}</head>`,
  )
  const isHomeHero = meta?.preloadImage === '/brand/hero.webp'
  if (isHomeHero && meta?.preloadImage) {
    const hero = `<style>#lcp-hero-wrap{position:absolute;inset:0 0 auto;height:min(92vh,52rem);z-index:0;overflow:hidden;pointer-events:none;background:#0f1610}#lcp-hero-wrap img{width:100%;height:100%;object-fit:cover;object-position:center 40%}#lcp-hero-wrap::after{content:'';position:absolute;inset:0;background:linear-gradient(to top,rgba(15,22,16,.9),rgba(15,22,16,.35),rgba(15,22,16,.1)),linear-gradient(to right,rgba(15,22,16,.55),transparent)}#lcp-hero-wrap.is-gone,#lcp-hero-wrap[hidden]{display:none!important}#root{position:relative;z-index:1}</style><div id="lcp-hero-wrap" aria-hidden="true"><img src="${escapeHtmlAttr(meta.preloadImage)}" alt="${escapeHtmlAttr(HOME_HERO_ALT)}" width="1280" height="720" fetchpriority="high"></div>`
    out = out.replace('<body>', `<body>${hero}`)
    // Tailwind bundle is render-blocking; don't wait on it to paint the shell LCP img.
    out = out.replace(
      /<link rel="stylesheet"([^>]*href="[^"]+\.css"[^>]*)>/i,
      `<link rel="stylesheet"$1 media="print" onload="this.media='all'">`,
    )
  }
  if (meta?.crawler) {
    out = injectCrawler(out, meta.crawler)
  }
  return out
}
