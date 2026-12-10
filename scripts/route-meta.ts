/**
 * Build-time route table for the Worker (raw-HTML SEO head injection + the
 * known-route list used for 404 handling). Bundled with esbuild and executed
 * by scripts/generate-sitemap.mjs — never shipped to the browser.
 *
 * All copy comes from src/lib/seoData.ts so the Worker cannot drift from what
 * the React app sets after hydration. og:image stays sitewide per scope.
 */
import { CATEGORY_OPTIONS, shopProducts } from '../src/data/catalog'
import { giftGuides } from '../src/data/giftGuides'
import { buyerGuides } from '../src/data/buyerGuides'
import { getProductEnrichment } from '../src/data/productEnrichments'
import { VIBE_LIST } from '../src/data/vibes'
import {
  DEFAULT_OG_IMAGE,
  organizationJsonLd,
  websiteJsonLd,
} from '../src/lib/seo'
import {
  finalizeRouteMeta,
  giftGuideSeo,
  buyerGuideSeo,
  buyerGuidesHubSeo,
  giftsHubSeo,
  aboutSeo,
  homeSeo,
  productSeo,
  quizSeo,
  shopSeo,
  vibeSeo,
  whySeo,
  type RouteMeta,
} from '../src/lib/seoData'

export type RouteMetaFile = {
  generatedAt: string
  ogImage: string
  globalJsonLd: Record<string, unknown>[]
  routes: Record<string, RouteMeta>
}

export function buildRouteMeta(): RouteMetaFile {
  const routes: Record<string, RouteMeta> = {}

  routes['/'] = finalizeRouteMeta(homeSeo())
  routes['/shop'] = finalizeRouteMeta(shopSeo({}))
  routes['/shop?limited=1'] = finalizeRouteMeta(shopSeo({ limited: true }))
  for (const c of CATEGORY_OPTIONS) {
    routes[`/shop?cat=${c.id}`] = finalizeRouteMeta(shopSeo({ cat: c.id }))
    routes[`/shop?cat=${c.id}&limited=1`] = finalizeRouteMeta(
      shopSeo({ cat: c.id, limited: true }),
    )
  }
  routes['/quiz'] = finalizeRouteMeta(quizSeo())
  routes['/why'] = finalizeRouteMeta(whySeo())
  routes['/about'] = finalizeRouteMeta(aboutSeo())
  routes['/privacy'] = finalizeRouteMeta({
    title: 'Privacy Policy',
    description: 'Privacy Policy for iBamboo.',
    path: '/privacy',
    crawler: {
      h1: 'Privacy Policy',
      paragraphs: [
        'iBamboo respects visitor privacy and uses minimal technical analytics to keep the catalog fast and reliable.',
        'When you follow an outbound link from iBamboo to Amazon, Amazon handles checkout, shipping, and payment data under its own privacy terms.',
      ],
      faq: [],
      disclosure: 'As an Amazon Associate, iBamboo may earn from qualifying purchases.',
    },
  } as any)
  routes['/terms'] = finalizeRouteMeta({
    title: 'Terms of Use',
    description: 'Terms of Use for iBamboo.',
    path: '/terms',
    crawler: {
      h1: 'Terms of Use',
      paragraphs: [
        'iBamboo is an editorial bamboo living storefront operated by SYMO, LLC. Product availability, pricing, and fulfillment are managed directly by Amazon.',
        'Product details and Best Sellers rankings are informational and subject to change on Amazon.',
      ],
      faq: [],
      disclosure: 'As an Amazon Associate, iBamboo may earn from qualifying purchases.',
    },
  } as any)
  routes['/gifts'] = finalizeRouteMeta(giftsHubSeo())
  routes['/guides'] = finalizeRouteMeta(buyerGuidesHubSeo())

  for (const g of buyerGuides) {
    routes[`/guides/${g.slug}`] = finalizeRouteMeta(buyerGuideSeo(g))
  }

  for (const g of giftGuides) {
    routes[`/gifts/${g.slug}`] = finalizeRouteMeta(giftGuideSeo(g))
  }

  for (const vibe of VIBE_LIST) {
    routes[`/vibe/${vibe.id}`] = finalizeRouteMeta(vibeSeo(vibe))
  }

  for (const p of shopProducts) {
    const enrichment = getProductEnrichment(p.slug)
    routes[`/product/${p.slug}`] = finalizeRouteMeta(
      productSeo(p, enrichment),
    )
  }

  return {
    generatedAt: new Date().toISOString().slice(0, 10),
    ogImage: DEFAULT_OG_IMAGE,
    globalJsonLd: [organizationJsonLd(), websiteJsonLd()],
    routes,
  }
}

export { shopProducts }
