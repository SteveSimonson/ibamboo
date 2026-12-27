import { AFFILIATE_DISCLOSURE } from '../lib/seoData'
import { Link, NavLink, Outlet, useLocation, useSearchParams } from 'react-router-dom'
import { Menu, Search, X } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import { formatExpiry, isBlackFridaySeason, limitedTimeCopy } from '../data/catalog'
import { VIBE_LIST, vibePath } from '../data/vibes'
import type { Category } from '../data/types'
import { GlobalSeo } from './Seo'
import { hideLcpHeroWrap } from '../lib/lcpHeroWrap'

type NavItem =
  | { kind: 'link'; to: string; label: string }
  | { kind: 'shop'; mode: 'cat'; cat: Category; label: string }

/**
 * Primary nav: Vibe check first, then rooms.
 * Shop all + Our story live elsewhere (Shop this week CTA, footer).
 */
const nav: NavItem[] = [
  { kind: 'link', to: '/quiz', label: 'Vibe check' },
  { kind: 'link', to: '/guides', label: 'Guides' },
  { kind: 'link', to: '/gifts', label: 'Gifts' },
  { kind: 'shop', mode: 'cat', cat: 'kitchen', label: 'Kitchen' },
  { kind: 'shop', mode: 'cat', cat: 'cutting-boards', label: 'Boards' },
  { kind: 'shop', mode: 'cat', cat: 'dining', label: 'Table' },
  { kind: 'shop', mode: 'cat', cat: 'bath', label: 'Bath' },
  { kind: 'shop', mode: 'cat', cat: 'desk', label: 'Desk' },
]

function shopHref(item: Extract<NavItem, { kind: 'shop' }>) {
  return `/shop?cat=${item.cat}`
}

function useShopNavActive() {
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  const cat = params.get('cat') || ''
  const onShop = pathname === '/shop' || pathname.startsWith('/shop/')

  return (item: NavItem): boolean => {
    if (item.kind === 'link') {
      if (item.to === '/quiz') return pathname.startsWith('/quiz')
      if (item.to === '/guides') return pathname.startsWith('/guides')
      if (item.to === '/gifts') return pathname.startsWith('/gifts')
      return pathname === item.to
    }
    if (!onShop) return false
    return cat === item.cat
  }
}

function navClass(active: boolean) {
  return `px-3.5 py-2 rounded-full text-[13px] font-semibold transition whitespace-nowrap ${
    active
      ? 'bg-ink text-paper'
      : 'text-ink-soft hover:bg-paper-2 hover:text-ink'
  }`
}

export function Layout() {
  const [open, setOpen] = useState(false)
  const menuButton = useRef<HTMLButtonElement>(null)
  const { pathname } = useLocation()
  const limited = limitedTimeCopy()
  const until = formatExpiry(limited.expiresAt ?? undefined)
  const isActive = useShopNavActive()

  useLayoutEffect(() => {
    if (pathname !== '/') hideLcpHeroWrap()
  }, [pathname])

  return (
    <div className="min-h-screen flex flex-col">
      <GlobalSeo />
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:rounded-lg focus:bg-ink focus:text-paper focus:px-4 focus:py-2 focus:text-sm focus:font-bold"
      >
        Skip to main content
      </a>
      {limited.active ? (
      <div className="bg-moss text-paper text-center text-[11px] sm:text-xs py-2.5 px-4 font-medium tracking-wide overflow-hidden min-w-0">
        <Link
          to="/shop?limited=1"
          className="block overflow-hidden min-w-0 truncate hover:underline underline-offset-2"
        >
          <span className="font-semibold text-gold">Limited-time options</span>
          {limited.count > 0 ? ` · ${limited.count} this week` : ''}
          {until ? ` · Refresh ${until}` : ''}
          <span className="text-paper/70">
            {' '}
            · Shop the house edit
          </span>
        </Link>
      </div>
      ) : isBlackFridaySeason() ? (
      <div className="bg-moss text-paper text-center text-[11px] sm:text-xs py-2.5 px-4 font-medium tracking-wide overflow-hidden min-w-0">
        <Link
          to="/gifts/black-friday"
          className="block overflow-hidden min-w-0 truncate hover:underline underline-offset-2"
        >
          <span className="font-semibold text-gold">Black Friday list</span>
          <span className="text-paper/70">
            {' '}
            · Prices live on Amazon · Confirm the piece count
          </span>
        </Link>
      </div>
      ) : null}

      <header
        onKeyDown={(event) => {
          if (open && event.key === 'Escape' && !event.defaultPrevented && menuButton.current?.getClientRects().length) {
            setOpen(false)
            menuButton.current.focus()
          }
        }}
        className="@container sticky top-0 z-50 bg-paper/92 backdrop-blur-xl border-b border-line shadow-[0_1px_0_rgba(18,26,18,0.04)]">
        <div className="mx-auto max-w-7xl @max-[20rem]:gap-1 @max-[20rem]:px-2 px-4 @min-[40rem]:px-6 h-16 @min-[40rem]:h-[4.75rem] flex items-center justify-between gap-4">
          <Link
            to="/"
            className="group flex min-w-0 items-center py-1"
            aria-label="iBamboo home"
          >
            <img
              src="/brand/logo-wordmark.png"
              alt="iBamboo"
              className="h-9 @min-[40rem]:h-11 w-auto max-w-full @min-[40rem]:max-w-[15rem] object-contain object-left transition duration-200 group-hover:opacity-85"
              width={395}
              height={114}
              decoding="async"
            />
          </Link>

          <nav
            className="hidden @min-[76rem]:flex items-center gap-0.5 flex-1 justify-center"
            aria-label="Primary"
          >
            {nav.map((item) => {
              const active = isActive(item)
              if (item.kind === 'link') {
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={() => navClass(active)}
                  >
                    {item.label}
                  </NavLink>
                )
              }
              const to = shopHref(item)
              return (
                <Link
                  key={to + item.label}
                  to={to}
                  className={navClass(active)}
                  aria-current={active ? 'page' : undefined}
                >
                  {item.label}
                </Link>
              )
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/shop"
              className="hidden @min-[48rem]:inline-flex items-center gap-1.5 text-[13px] font-semibold text-ink-soft hover:text-bamboo px-2"
            >
              <Search className="size-4" />
              Search
            </Link>
            <Link
              to={limited.active ? '/shop?limited=1' : '/shop'}
              className="inline-flex btn-primary !py-2.5 !px-2.5 @min-[40rem]:!px-5 text-xs @max-[20rem]:!hidden overflow-hidden min-w-0 truncate"
            >
              {limited.active ? 'Shop this week' : 'Shop the house'}
            </Link>
            <button
              type="button"
              className="@min-[76rem]:hidden p-2.5 rounded-xl border border-line bg-card"
              onClick={() => setOpen((v) => !v)}
              aria-label={open ? 'Close menu' : 'Open menu'}
              ref={menuButton}
              aria-expanded={open}
            >
              {open ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>
          </div>
        </div>

        {open && (
          <div className="@min-[76rem]:hidden max-h-[calc(100dvh-5rem)] overflow-y-auto border-t border-line bg-paper/98 px-4 py-3 space-y-1 shadow-lg">
            {nav.map((item) => {
              const active = isActive(item)
              const to = item.kind === 'link' ? item.to : shopHref(item)
              return (
                <Link
                  key={to + item.label}
                  to={to}
                  onClick={() => setOpen(false)}
                  className={`block px-3 py-3 rounded-xl text-sm font-semibold transition ${
                    active ? 'bg-ink text-paper' : 'hover:bg-paper-2'
                  }`}
                  aria-current={active ? 'page' : undefined}
                >
                  {item.label}
                </Link>
              )
            })}
            <Link
              to={limited.active ? '/shop?limited=1' : '/shop'}
              onClick={() => setOpen(false)}
              className="btn-primary w-full !py-3 mt-2 text-sm whitespace-normal"
            >
              {limited.active ? 'Shop this week' : 'Shop the house'}
            </Link>
          </div>
        )}
      </header>

      <main id="main" tabIndex={-1} className="flex-1 scroll-mt-20">
        <Outlet />
      </main>

      <footer className="@container mt-auto bg-charcoal text-paper">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-16 grid @min-[36rem]:grid-cols-2 @min-[64rem]:grid-cols-12 gap-10">
          <div className="@min-[64rem]:col-span-5 space-y-5">
            <Link to="/" className="inline-block">
              <img
                src="/brand/logo-wordmark-white.png"
                alt="iBamboo"
                className="h-10 sm:h-11 w-auto object-contain object-left opacity-95"
                width={395}
                height={114}
                decoding="async"
              />
            </Link>
            <p className="text-sm text-paper/65 leading-relaxed max-w-sm font-light">
              A destination for bamboo living—kitchen, table, bath, workspace,
              and home.
            </p>
          </div>
          <div className="@min-[64rem]:col-span-2">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-gold mb-4">
              Shop
            </p>
            <ul className="space-y-2.5 text-sm text-paper/70">
              <li>
                <Link to="/shop" className="hover:text-leaf">
                  All products
                </Link>
              </li>
              <li>
                <Link to="/shop?cat=kitchen" className="hover:text-leaf">
                  Kitchen
                </Link>
              </li>
              <li>
                <Link to="/shop?cat=cutting-boards" className="hover:text-leaf">
                  Boards
                </Link>
              </li>
              <li>
                <Link to="/shop?cat=desk" className="hover:text-leaf">
                  Workspace
                </Link>
              </li>
            </ul>
          </div>
          <div className="@min-[64rem]:col-span-2">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-gold mb-4">
              Brand
            </p>
            <ul className="space-y-2.5 text-sm text-paper/70">
              <li>
                <Link to="/why" className="hover:text-leaf">
                  Our story
                </Link>
              </li>
              <li>
                <Link to="/guides" className="hover:text-leaf">
                  Buyer guides
                </Link>
              </li>
              <li>
                <Link to="/gifts" className="hover:text-leaf">
                  Gift guides
                </Link>
              </li>
              <li>
                <Link to="/quiz" className="hover:text-leaf">
                  Vibe check
                </Link>
              </li>
            </ul>
          </div>
          <div className="@min-[64rem]:col-span-3">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-gold mb-4">
              Vibes
            </p>
            <ul className="space-y-2.5 text-sm text-paper/70">
              <li>
                <Link to="/quiz" className="hover:text-leaf font-semibold text-paper/85">
                  Find yours
                </Link>
              </li>
              {VIBE_LIST.map((v) => (
                <li key={v.id}>
                  <Link
                    to={vibePath(v.id)}
                    className="hover:text-leaf inline-flex items-center gap-2"
                  >
                    <img
                      src={v.avatar.image}
                      alt={v.title}
                      className="size-5 rounded-full object-cover object-top"
                      loading="lazy"
                    />
                    {v.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10 py-4 px-4 text-center text-[11px] text-paper/40 tracking-wide space-y-1.5">
          <p>© {new Date().getFullYear()} iBamboo · Bamboo living, elevated</p>
          <p>
            {AFFILIATE_DISCLOSURE}{' '}
            <Link to="/about" className="underline hover:text-paper">
              About
            </Link>
            {' · '}
            <Link to="/privacy" className="underline hover:text-paper">
              Privacy
            </Link>
            {' · '}
            <Link to="/terms" className="underline hover:text-paper">
              Terms
            </Link>
          </p>
        </div>
      </footer>
    </div>
  )
}
