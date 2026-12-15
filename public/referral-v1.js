// Public product URLs only. No recipient details, arbitrary parameters or persistent IDs.
(() => {
  if (!window.customElements || customElements.get('product-share')) return
  const channels = ['friend', 'newsletter', 'social', 'partner']
  class ProductShare extends HTMLElement {
    connectedCallback() {
      if (this.shadowRoot || !/^\/product\/[a-z0-9-]+\/?$/i.test(location.pathname)) return
      const page = new URL(location.href)
      const source = page.searchParams.get('utm_source')
      const channel = channels.includes(source) && page.searchParams.get('utm_campaign') === 'picks' ? source : 'other'
      const link = new URL(page.pathname, page.origin)
      link.search = 'utm_source=friend&utm_medium=referral&utm_campaign=picks'
      const record = action => {
        if (navigator.globalPrivacyControl || navigator.doNotTrack === '1') return
        fetch('/api/referral/' + channel + '/' + action, {
          method: 'POST', credentials: 'omit', keepalive: true, referrerPolicy: 'origin',
        }).catch(() => {})
      }
      const root = this.attachShadow({mode: 'open'})
      root.innerHTML = `
        <style>
          :host{display:block;margin:6px 0;color:inherit;font:inherit}
          div{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
          button,input{font:inherit;font-size:14px;color:inherit;background:transparent}
          button{display:inline-flex;align-items:center;gap:7px;min-height:44px;cursor:pointer;
            border:1px solid currentColor;border-radius:32px;padding:7px 14px;font-weight:600}
          button:hover{background:color-mix(in srgb,currentColor 7%,transparent)}
          button:focus-visible{outline:2px solid currentColor;outline-offset:3px}
          input{box-sizing:border-box;width:100%;padding:8px;border:1px solid currentColor}
          [hidden]{display:none}span{font-size:13px}svg{width:16px;height:16px;stroke:currentColor;stroke-width:1.7;fill:none}
        </style>
        <div>
          <button type="button" hidden><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 16V3m-5 5 5-5 5 5M4 13v8h16v-8"/></svg>Share</button>
          <button type="button"><svg aria-hidden="true" viewBox="0 0 24 24"><rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15 5V3H3v12h2"/></svg>Copy link</button>
          <span role="status"></span>
        </div>
        <input aria-label="Product link" hidden readonly>`
      const [share,copy] = root.querySelectorAll('button')
      const status = root.querySelector('span')
      const field = root.querySelector('input')
      share.hidden = typeof navigator.share !== 'function'
      share.onclick = async () => {
        status.textContent = ''
        try {
          await navigator.share({title: document.title, url: link.href})
          record('share')
        } catch (e) {
          if (e.name !== 'AbortError') status.textContent = 'Use Copy link instead.'
        }
      }
      copy.onclick = async () => {
        try {
          await navigator.clipboard.writeText(link.href)
          field.hidden = true
          status.textContent = 'Link copied'
          record('copy')
        } catch {
          field.value = link.href
          field.hidden = false
          field.focus()
          field.select()
          status.textContent = 'Select and copy the link below.'
        }
      }
      this.track = e => {
        const a = e.target.closest?.('a[href]')
        if (a && ['www.amazon.com','amazon.com','www.hcgamerlife.com'].includes(a.hostname)) record('outbound')
      }
      document.addEventListener('click', this.track, true)
      record('view')
    }
    disconnectedCallback() {
      if (this.track) document.removeEventListener('click', this.track, true)
    }
  }
  customElements.define('product-share', ProductShare)
})()
