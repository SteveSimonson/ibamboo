import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { buyerGuides } from '../data/buyerGuides'
import type { Product } from '../data/types'

export function ProductComparison({
  product, alternatives,
}: { product: Product; alternatives: Product[] }) {
  const guides = buyerGuides.filter(g => g.productEntries.some(e => e.productSlug === product.slug))
  return (
    <section id="compare" className="mt-16 scroll-mt-28" aria-labelledby="compare-heading">
      <h2 id="compare-heading" className="font-display text-3xl font-semibold">
        {alternatives.length ? 'Compare options' : 'How we choose'}
      </h2>
      <p className="my-4 max-w-3xl text-sm leading-relaxed text-ink-soft">
        We compare catalog details such as materials, dimensions and care needs with the space and routines a piece will have to fit. These are editorial judgments. We haven’t tested every item. Check the exact variant and current price on Amazon.
      </p>
      {alternatives.length > 0 && (
        <div className="grid gap-3 md:grid-cols-3">
          {[product, ...alternatives.slice(0, 2)].map((item, i) => (
            <article key={item.id} className="rounded-xl border border-line bg-card p-4">
              <p className="label-micro mb-2">{i === 0 ? 'This item' : 'Alternative'}</p>
              <h3 className="font-display text-xl font-semibold">
                {i === 0 ? item.name : (
                  <Link to={`/product/${item.slug}`} className="underline underline-offset-4">{item.name}</Link>
                )}
              </h3>
              <p className="mt-2 text-sm text-ink-soft">{item.tagline}</p>
              <dl className="mt-3 space-y-2 text-sm">
                {item.specs.filter(spec => !/price|rating|stars/i.test(spec.label) && !item.tagline.includes(spec.value)).slice(0, 2).map(spec => (
                  <div key={spec.label}>
                    <dt className="font-semibold">{spec.label}</dt>
                    <dd className="text-ink-soft">{spec.value}</dd>
                  </div>
                ))}
              </dl>
            </article>
          ))}
        </div>
      )}
      {guides.length > 0 && (
        <nav aria-label="Related buying guides" className="mt-6 flex flex-wrap gap-4">
          {guides.map(g => (
            <Link className="text-sm font-semibold underline underline-offset-4" key={g.slug} to={`/guides/${g.slug}`}>{g.title}</Link>
          ))}
        </nav>
      )}
    </section>
  )
}

export function MobileOffer({ href, onClick }: { href: string; onClick: () => void }) {
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const offer = document.querySelector('[data-primary-offer]')
    if (!offer || typeof IntersectionObserver === 'undefined') return
    const footer = document.querySelector('footer')
    let passedOffer = false
    let inFooter = false
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.target === offer) passedOffer = entry.boundingClientRect.bottom <= 0
        if (entry.target === footer) inFooter = entry.isIntersecting
      }
      setVisible(passedOffer && !inFooter)
    })
    observer.observe(offer)
    if (footer) observer.observe(footer)
    return () => observer.disconnect()
  }, [href])
  if (!visible) return null
  return (
    <div className="fixed bottom-0 inset-x-0 z-40 lg:hidden border-t border-line bg-paper/95 backdrop-blur-xl p-3"
      style={{ paddingBottom: 'calc(.75rem + env(safe-area-inset-bottom))' }}>
      <a href={href} target="_blank" rel="noopener noreferrer sponsored"
        className="btn-amazon !w-full !py-3.5" onClick={onClick}>
        Check price on Amazon (paid link)
      </a>
    </div>
  )
}
