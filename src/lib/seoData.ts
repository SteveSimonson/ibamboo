import { similarProducts, youMayAlsoLike } from '../data/catalog'
/**
 * Per-route SEO descriptors — single source of truth shared by the React
 * pages (client hydration via <Seo>) and the build-time route-meta generator
 * (scripts/route-meta.ts) that feeds the Worker's raw-HTML head injection.
 * Pure and isomorphic: no DOM access.
 */

import {
  CATEGORY_LABELS,
  categoryLabel,
  filterProducts,
  getProduct,
  limitedTimeCopy,
  productGalleryThumbs,
  productImageChain,
} from '../data/catalog'
import { getCategoryHero } from '../data/categoryHeroes'
import { giftGuides } from '../data/giftGuides'
import { buyerGuides } from '../data/buyerGuides'
import type {
  Category,
  BuyerGuide,
  GiftGuide,
  Product,
  ProductEnrichment,
} from '../data/types'
import type { VibeProfile } from '../data/vibes'
import { isQuietPlaceholder } from './productImages'
import {
  DEFAULT_DESCRIPTION,
  DEFAULT_TITLE,
  absoluteUrl,
  breadcrumbJsonLd,
  clipMeta,
  faqPageJsonLd,
  itemListJsonLd,
  pageTitle,
  productJsonLd,
  type CrawlerBody,
  type PageSeo,
} from './seo'

export const AFFILIATE_DISCLOSURE =
  'As an Amazon Associate, iBamboo earns from qualifying purchases.'

function collapseWs(s: string): string {
  return s.replace(/\s+/g, ' ').trim()
}

/** Keep crawler judgment in the 2–6 paragraph / ~400-word band. */
export function takeCrawlerParagraphs(
  parts: string[],
  maxWords = 400,
  maxParagraphs = 6,
): string[] {
  const out: string[] = []
  let used = 0
  for (const raw of parts) {
    const text = collapseWs(raw)
    if (!text) continue
    if (out.length >= maxParagraphs || used >= maxWords) break
    const words = text.split(' ')
    if (used + words.length <= maxWords) {
      out.push(text)
      used += words.length
      continue
    }
    const remain = maxWords - used
    if (remain >= 20) {
      out.push(`${words.slice(0, remain).join(' ')}…`)
    }
    break
  }
  return out
}

function productCrawler(p: Product, enrichment?: ProductEnrichment): CrawlerBody {
  const similar = similarProducts(p)
  const related = youMayAlsoLike(p, 8)
    .filter(item => !similar.some(peer => peer.id === item.id))
    .slice(0, 4)
  const links = [
    ...[...similar, ...related].map(item => ({ href: `/product/${item.slug}`, label: item.name })),
    ...buyerGuides.filter(g => g.productEntries.some(e => e.productSlug === p.slug))
      .map(g => ({ href: `/guides/${g.slug}`, label: g.title })),
  ]
  if (enrichment) {
    return {
      links,
      h1: p.name,
      paragraphs: takeCrawlerParagraphs([
        enrichment.reviewSnapshot.verdict,
        ...enrichment.blog.sections.slice(0, 3).map((s) => s.body),
      ]),
      faq: enrichment.faq.map(({ q, a }) => ({ q, a })),
      disclosure: AFFILIATE_DISCLOSURE,
    }
  }
  return {
    links,
    h1: p.name,
    paragraphs: [p.tagline, p.description]
      .map((s) => (s ? collapseWs(s) : ''))
      .filter(Boolean),
    faq: [],
    disclosure: AFFILIATE_DISCLOSURE,
  }
}

function guideCrawler(g: BuyerGuide): CrawlerBody {
  return {
    h1: g.title,
    paragraphs: takeCrawlerParagraphs([
      g.dek,
      g.intro,
      ...g.sections.map((s) => s.body),
    ]),
    faq: g.faq.map(({ q, a }) => ({ q, a })),
    disclosure: AFFILIATE_DISCLOSURE,
  }
}

export function homeSeo(): PageSeo {
  return {
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    path: '/',
    image: '/brand/hero.webp',
    preloadImage: '/brand/hero.webp',
  }
}

export const CUTTING_BOARDS_FAQS: { q: string; a: string }[] = [
  {
    q: 'Are bamboo cutting boards good for kitchen knives?',
    a: 'Yes, when you choose an end-grain or well-oiled Moso bamboo board. Bamboo is slightly harder than maple (around 1,380 Janka) and resists deep knife scarring, making it durable for daily prep while gentler on blades than glass, marble, or stone.',
  },
  {
    q: 'What is the difference between edge-grain and end-grain bamboo cutting boards?',
    a: 'Edge-grain bamboo boards are lighter, thinner, and ideal for everyday fruit, vegetable, and serving prep. End-grain bamboo butcher blocks orient the fibers vertically so the blade slips between fibers, offering better self-healing and heft for heavy chopping.',
  },
  {
    q: 'Can you put a bamboo cutting board in the dishwasher?',
    a: 'No. Dishwasher heat and prolonged soaking cause bamboo laminations to swell, warp, or split. Hand-wash with warm mild soap, wipe dry immediately, stand upright to air-dry, and condition monthly with food-grade mineral oil or beeswax board cream.',
  },
  {
    q: 'What thickness should I look for in a bamboo cutting board?',
    a: 'For everyday meal prep, look for at least 0.6 to 0.75 inches thick so the board resists warping. For heavy carving or countertop butcher-block use, choose 1 to 1.5 inches thick with a perimeter juice groove and side grip handles.',
  },
]

export function shopSeo(opts: {
  cat?: string
  limited?: boolean
  q?: string
}): PageSeo {
  const rawCat = opts.cat || ''
  const cat = rawCat && rawCat in CATEGORY_LABELS ? (rawCat as Category) : ''
  const limited = opts.limited === true && limitedTimeCopy().active
  const q = opts.q || ''
  const categoryHero = getCategoryHero(cat || null)
  const matched = filterProducts({ cat, q, limited })
  const count = matched.length

  const path = cat
    ? `/shop?cat=${cat}${limited ? '&limited=1' : ''}`
    : limited
      ? '/shop?limited=1'
      : q
        ? `/shop?q=${encodeURIComponent(q)}`
        : '/shop'

  const title = cat
    ? cat === 'cutting-boards'
      ? 'Best Bamboo Cutting Boards (Kitchen & Bulk Picks)'
      : `Bamboo ${CATEGORY_LABELS[cat]} — Top Rated Picks`
    : limited
      ? 'This week’s limited bamboo options'
      : 'Shop Bamboo Cutting Boards, Kitchen & Home Picks'

  const description =
    cat && categoryHero
      ? clipMeta(
          `${categoryHero.blurb} Browse ${count} bamboo ${CATEGORY_LABELS[cat].toLowerCase()} picks on iBamboo; buy on Amazon.`,
        )
      : limited
        ? 'Amazon Best Sellers bamboo edit for kitchen, table, bath, and desk. Limited-time options that refresh weekly—discover on iBamboo, buy on Amazon.'
        : 'Shop bamboo kitchen tools, cutting boards, tabletop, bath, desk, and home. Discover the collection on iBamboo; complete purchase on Amazon.'

  const crumbs = [
    { name: 'Home', path: '/' },
    { name: 'Shop', path: '/shop' },
  ]
  if (cat) {
    crumbs.push({
      name: CATEGORY_LABELS[cat],
      path: `/shop?cat=${cat}`,
    })
  } else if (limited) {
    crumbs.push({ name: 'This week', path: '/shop?limited=1' })
  }

  const isCuttingBoards = cat === 'cutting-boards'
  const shopJsonLd: Record<string, unknown>[] = [breadcrumbJsonLd(crumbs)]
  if (isCuttingBoards) {
    const faqLd = faqPageJsonLd(CUTTING_BOARDS_FAQS, path)
    if (faqLd) shopJsonLd.push(faqLd)
    if (matched.length > 0) {
      shopJsonLd.push(
        itemListJsonLd({
          name: 'Best Bamboo Cutting Boards',
          path,
          items: matched.slice(0, 20).map((p, i) => ({
            name: p.name,
            path: `/product/${p.slug}`,
            position: i + 1,
          })),
        }),
      )
    }
  }

  return {
    title,
    description,
    path,
    image: categoryHero?.image || '/brand/social.png',
    preloadImage: cat && categoryHero ? categoryHero.image : undefined,
    jsonLd: shopJsonLd,
    crawler: {
      h1: title,
      paragraphs: takeCrawlerParagraphs([
        description,
        ...(isCuttingBoards
          ? [
              'Compare Moso and carbonized bamboo cutting boards by thickness, juice grooves, multi-piece nesting sets, and stand storage before buying on Amazon.',
            ]
          : []),
        'Every bamboo item on iBamboo is organized by room and material weight so you can compare cutting boards, kitchen prep tools, bath mats, tabletop trays, and desk organizers in one calm catalog before checking out on Amazon.',
      ]),
      faq: isCuttingBoards ? CUTTING_BOARDS_FAQS : [],
      disclosure: AFFILIATE_DISCLOSURE,
      links: [
        ...Object.entries(CATEGORY_LABELS).map(([id, label]) => ({
          href: `/shop?cat=${id}`,
          label: `${label} bamboo`,
        })),
        ...matched.map((p) => ({
          href: `/product/${p.slug}`,
          label: p.name,
        })),
      ],
    },
  }
}

export function productSeo(
  p: Product,
  enrichment?: ProductEnrichment,
): PageSeo {
  const productPath = `/product/${p.slug}`
  // SL1000: og/schema images should be high-res (PDP-grade), not card thumbs
  const thumbs = productGalleryThumbs(p, 1000)
  const mainChain = productImageChain(p, 1000)
  const ogImage =
    thumbs[0] ||
    mainChain.find((u) => !isQuietPlaceholder(u) && !u.startsWith('data:')) ||
    '/brand/social.png'

  const descBase = enrichment
    ? `${p.tagline} ${enrichment.reviewSnapshot.verdict}`
    : `${p.tagline} ${p.description} Bamboo ${categoryLabel(p.category).toLowerCase()} on iBamboo — buy on Amazon.`

  const jsonLd: Record<string, unknown>[] = [
    productJsonLd({
      name: p.name,
      description: enrichment
        ? `${p.description} ${enrichment.reviewSnapshot.verdict}`
        : p.description || p.tagline,
      path: productPath,
      editorial: enrichment?.reviewSnapshot,
      images: (thumbs.length ? thumbs : mainChain).filter(
        (u) => !isQuietPlaceholder(u),
      ),
      asin: p.asin,
      brand: p.brand,
      category: categoryLabel(p.category),
    }),
    breadcrumbJsonLd([
      { name: 'Home', path: '/' },
      { name: 'Shop', path: '/shop' },
      {
        name: categoryLabel(p.category),
        path: `/shop?cat=${p.category}`,
      },
      { name: p.name, path: productPath },
    ]),
  ]

  if (enrichment?.faq?.length) {
    const faqLd = faqPageJsonLd(enrichment.faq, productPath)
    if (faqLd) jsonLd.push(faqLd)
  }

  return {
    title: p.name,
    description: clipMeta(descBase.replace(/\s+/g, ' ')),
    path: productPath,
    image: ogImage,
    type: 'product',
    jsonLd,
    crawler: productCrawler(p, enrichment),
  }
}

export function vibeSeo(vibe: VibeProfile): PageSeo {
  const path = `/vibe/${vibe.id}`
  const vibeDesc = clipMeta(
    `${vibe.tagline} ${vibe.story} Meet ${vibe.avatar.name} and shop rooms that match the ${vibe.title} lifestyle on iBamboo.`,
  )
  return {
    title: `${vibe.title} — bamboo vibe card`,
    description: vibeDesc,
    path,
    image: vibe.avatar.image,
    preloadImage: vibe.scene.image,
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: vibe.title,
        description: vibe.tagline,
        url: absoluteUrl(path),
      },
      breadcrumbJsonLd([
        { name: 'Home', path: '/' },
        { name: 'Vibe check', path: '/quiz' },
        { name: vibe.title, path },
      ]),
    ],
    crawler: {
      h1: `${vibe.title} — ${vibe.avatar.name}`,
      paragraphs: takeCrawlerParagraphs([
        vibe.tagline,
        vibe.story,
        `Explore bamboo kitchen, table, bath, and desk pieces matched to the ${vibe.title} energy.`,
      ]),
      faq: [],
      disclosure: AFFILIATE_DISCLOSURE,
      links: Object.entries(CATEGORY_LABELS).map(([id, label]) => ({
        href: `/shop?cat=${id}`,
        label: `Shop ${label.toLowerCase()}`,
      })),
    },
  }
}

export function whySeo(): PageSeo {
  const description =
    'iBamboo is a destination for natural bamboo living—kitchen, table, bath, and desk. We curate the collection; Amazon handles fulfillment you already trust.'
  return {
    title: 'Our story — bamboo for the whole house',
    description,
    path: '/why',
    image: '/brand/landing-forest.webp',
    preloadImage: '/brand/landing-forest.webp',
    type: 'article',
    crawler: {
      h1: 'Our story — bamboo for the whole house',
      paragraphs: takeCrawlerParagraphs([
        description,
        'Instead of drowning shoppers in thousands of mismatched plastic-and-wood knockoffs, iBamboo gathers cohesive bamboo pieces across every room in the house and links directly to Amazon listings.',
      ]),
      faq: [],
      disclosure: AFFILIATE_DISCLOSURE,
    },
  }
}

const ABOUT_DESCRIPTION =
  'iBamboo is a bamboo living storefront for kitchen, table, bath, desk, and home. Discover the edit here. Buy on Amazon.'

export function aboutSeo(): PageSeo {
  const path = '/about'
  return {
    title: 'About iBamboo',
    description: ABOUT_DESCRIPTION,
    path,
    type: 'article',
    jsonLd: [
      breadcrumbJsonLd([
        { name: 'Home', path: '/' },
        { name: 'About', path },
      ]),
      {
        '@context': 'https://schema.org',
        '@type': 'AboutPage',
        name: 'About iBamboo',
        description: ABOUT_DESCRIPTION,
        url: absoluteUrl(path),
      },
    ],
    crawler: {
      h1: 'About iBamboo',
      paragraphs: takeCrawlerParagraphs([
        'iBamboo is a bamboo living storefront. We gather kitchen, table, bath, desk, and home pieces so you can browse a calmer house language in one place, then continue to Amazon when you are ready to buy.',
        'iBamboo keeps a short house edit of bamboo living pieces. A Best Sellers rank shows only while that list is current. Prices and delivery live on Amazon.',
        'We are an Amazon Associates editorial site. We do not warehouse, sell, or ship the products featured here. Checkout, shipping, taxes, and returns belong to Amazon or the listed seller.',
        'iBamboo is operated by SYMO, LLC, Sheridan, Wyoming, USA.',
      ]),
      faq: [],
      disclosure: AFFILIATE_DISCLOSURE,
    },
  }
}

export function quizSeo(): PageSeo {
  const description =
    'Take the 60-second Bamboo Vibe Check. Match with a bamboo lifestyle persona—craft, ritual, focus, host, or nest—then shop rooms that fit.'
  return {
    title: 'Bamboo Vibe Check — find your house energy',
    description,
    path: '/quiz',
    crawler: {
      h1: 'Bamboo Vibe Check — find your house energy',
      paragraphs: takeCrawlerParagraphs([
        description,
        'Choose your household rhythm across six quick prompts to pair with Craft, Ritual, Focus, Host, Nest, or Patio bamboo collections.',
      ]),
      faq: [],
      disclosure: AFFILIATE_DISCLOSURE,
      links: [
        { href: '/vibe/craft', label: 'Craft vibe' },
        { href: '/vibe/ritual', label: 'Ritual vibe' },
        { href: '/vibe/focus', label: 'Focus vibe' },
        { href: '/vibe/host', label: 'Host vibe' },
        { href: '/vibe/nest', label: 'Nest vibe' },
        { href: '/vibe/patio', label: 'Patio vibe' },
      ],
    },
  }
}

export function giftsHubSeo(): PageSeo {
  const description = clipMeta(
    `Housewarming, host, kitchen, eco, and Christmas home gifts — ${giftGuides.length} curated iBamboo guides. Chosen here; buy on Amazon.`,
  )
  return {
    title: 'Bamboo gift guides',
    description,
    path: '/gifts',
    image: '/brand/soho-collection.webp',
    jsonLd: [
      breadcrumbJsonLd([
        { name: 'Home', path: '/' },
        { name: 'Gifts', path: '/gifts' },
      ]),
      itemListJsonLd({
        name: 'iBamboo bamboo gift guides',
        path: '/gifts',
        items: giftGuides.map((g, i) => ({
          name: g.title,
          path: `/gifts/${g.slug}`,
          position: i + 1,
        })),
      }),
    ],
    crawler: {
      h1: 'Bamboo gift guides',
      paragraphs: takeCrawlerParagraphs([
        description,
        'Browse seasonal and host-ready bamboo gift guides spanning cutting boards, serving platters, spa bath caddies, and workspace trays.',
      ]),
      faq: [],
      disclosure: AFFILIATE_DISCLOSURE,
      links: giftGuides.map((g) => ({
        href: `/gifts/${g.slug}`,
        label: g.title,
      })),
    },
  }
}

export function giftGuideSeo(g: GiftGuide): PageSeo {
  const path = `/gifts/${g.slug}`
  const products = g.productEntries
    .map((e) => getProduct(e.productSlug))
    .filter(Boolean) as Product[]

  const jsonLd: Record<string, unknown>[] = [
    breadcrumbJsonLd([
      { name: 'Home', path: '/' },
      { name: 'Gifts', path: '/gifts' },
      { name: g.title, path },
    ]),
    itemListJsonLd({
      name: g.title,
      path,
      items: products.map((p, i) => ({
        name: p.name,
        path: `/product/${p.slug}`,
        position: g.productEntries[i]?.rank ?? i + 1,
      })),
    }),
  ]

  if (g.faq.length) {
    const faqLd = faqPageJsonLd(g.faq, path)
    if (faqLd) jsonLd.push(faqLd)
  }

  return {
    title: g.title,
    description: clipMeta(
      `${g.dek} ${g.productEntries.length} bamboo picks on iBamboo. Updated ${g.updatedAt.slice(0, 4)}.`,
    ),
    path,
    type: 'article',
    image: g.heroImage || products[0]?.images?.[0] || '/brand/social.png',
    jsonLd,
    crawler: {
      h1: g.title,
      paragraphs: takeCrawlerParagraphs([
        g.dek,
        `${g.productEntries.length} curated bamboo gift recommendations selected for ${g.primaryQuery}.`,
      ]),
      faq: g.faq.map(({ q, a }) => ({ q, a })),
      disclosure: AFFILIATE_DISCLOSURE,
      links: products.map((p) => ({
        href: `/product/${p.slug}`,
        label: p.name,
      })),
    },
  }
}


export function buyerGuidesHubSeo(): PageSeo {
  const title = 'Buyer guides — boards, bath, desk, table'
  const description = clipMeta(
    `${buyerGuides.length} high-intent iBamboo guides: cutting board care, prep boards, humid baths, kitchen swaps, picnic gear, entry trays, desks, hosting, dinnerware, utensils. Catalog-backed.`,
  )
  return {
    title,
    description,
    path: '/guides',
    image: '/brand/social.png',
    jsonLd: [
      breadcrumbJsonLd([
        { name: 'Home', path: '/' },
        { name: 'Guides', path: '/guides' },
      ]),
      itemListJsonLd({
        name: 'iBamboo buyer guides',
        path: '/guides',
        items: buyerGuides.map((g, i) => ({
          name: g.title,
          path: `/guides/${g.slug}`,
          position: i + 1,
        })),
      }),
    ],
    crawler: {
      h1: title,
      paragraphs: [description],
      faq: [],
      disclosure: AFFILIATE_DISCLOSURE,
      links: buyerGuides.map((g) => ({
        href: `/guides/${g.slug}`,
        label: g.title,
      })),
    },
  }
}

export function buyerGuideSeo(g: BuyerGuide): PageSeo {
  const path = `/guides/${g.slug}`
  const products = g.productEntries
    .map((e) => getProduct(e.productSlug))
    .filter(Boolean) as Product[]

  const jsonLd: Record<string, unknown>[] = [
    breadcrumbJsonLd([
      { name: 'Home', path: '/' },
      { name: 'Guides', path: '/guides' },
      { name: g.title, path },
    ]),
    itemListJsonLd({
      name: g.title,
      path,
      items: products.map((p, i) => ({
        name: p.name,
        path: `/product/${p.slug}`,
        position: g.productEntries[i]?.rank ?? i + 1,
      })),
    }),
  ]

  if (g.faq.length) {
    const faqLd = faqPageJsonLd(g.faq, path)
    if (faqLd) jsonLd.push(faqLd)
  }

  return {
    title: g.title,
    description: clipMeta(
      `${g.dek} ${g.productEntries.length} bamboo picks on iBamboo. Updated ${g.updatedAt.slice(0, 4)}.`,
    ),
    path,
    type: 'article',
    image: g.heroImage || products[0]?.images?.[0] || '/brand/social.png',
    jsonLd,
    crawler: {
      ...guideCrawler(g),
      links: products.map((p) => ({
        href: `/product/${p.slug}`,
        label: p.name,
      })),
    },
  }
}

/** Rendered head values for one route (pageTitle/clipMeta applied, absolute URLs). */
export type RouteMeta = {
  title: string
  description: string
  canonical: string
  robots: string
  ogType: 'website' | 'product'
  jsonLd: Record<string, unknown>[] | null
  /** Same-origin LCP image the Worker preloads; absent when the route has none */
  preloadImage?: string
  crawler?: CrawlerBody
}

/**
 * Final head values exactly as src/components/Seo.tsx computes them at runtime.
 * Used by the route-meta generator; og:image is handled separately (sitewide).
 */
export function finalizeRouteMeta(seo: PageSeo): RouteMeta {
  const jsonLd = seo.jsonLd
    ? Array.isArray(seo.jsonLd)
      ? seo.jsonLd
      : [seo.jsonLd]
    : null
  return {
    title: pageTitle(seo.title || DEFAULT_TITLE),
    description: clipMeta(seo.description || DEFAULT_DESCRIPTION),
    canonical: absoluteUrl(seo.path || '/'),
    robots: seo.noindex ? 'noindex,nofollow' : 'index,follow',
    ogType: seo.type === 'product' ? 'product' : 'website',
    jsonLd,
    // undefined keys drop out of routeMeta.json on JSON.stringify
    preloadImage: seo.preloadImage,
    ...(seo.crawler ? { crawler: seo.crawler } : {}),
  }
}
