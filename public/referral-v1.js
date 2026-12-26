// Public product URLs only. No recipient details, arbitrary parameters or persistent IDs.
(() => {
  if (!window.customElements || customElements.get('product-share')) return
  // A sticky header or purchase bar can cover a control the browser considers in view.
  function revealFocus(event) {
    if (!location.pathname.startsWith('/product/')) return
    const control = event.target
    if (!(control instanceof HTMLElement) || !control.matches('button:focus-visible, a[href]:focus-visible')) return
    const owner = control.getRootNode().host || control
    if (!owner.closest('main, product-share')) return
    requestAnimationFrame(() => {
      if (!control.matches(':focus-visible')) return
      const box = control.getBoundingClientRect()
      const x = box.left + box.width / 2
      if (!box.height || box.height >= innerHeight || x < 0 || x >= innerWidth) return
      const covered = y => {
        if (y < 0 || y >= innerHeight) return true
        let hit = document.elementFromPoint(x, y)
        if (!hit || owner.contains(hit)) return false
        while (hit && !hit.contains(owner)) {
          const position = getComputedStyle(hit).position
          if (position === 'sticky' || position === 'fixed') return true
          hit = hit.parentElement
        }
        return false
      }
      if (covered(box.top + 1) || covered(box.bottom - 1)) {
        control.scrollIntoView({block: 'center', inline: 'nearest', behavior: 'instant'})
      }
    })
  }
  document.addEventListener('focusin', revealFocus)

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
      // Focus moves between shadow controls do not bubble past their host.
      root.addEventListener('focusin', revealFocus)
      root.innerHTML = `
        <style>
          :host{display:block;margin:6px 0;color:inherit;font:inherit}
          div{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
          button,input{font:inherit;font-size:max(14px,.875rem);line-height:1.35;color:inherit;background:transparent}
          button{display:inline-flex;align-items:center;gap:7px;min-height:44px;cursor:pointer;
            border:1px solid currentColor;border-radius:32px;padding:7px 14px;font-weight:600}
          button:hover{background:color-mix(in srgb,currentColor 7%,transparent)}
          input:focus-visible,button:focus-visible{outline:2px solid currentColor;outline-offset:3px}
          .copy{display:inline-grid;grid-template-columns:16px auto}
          .copy svg{grid-area:1/1}
          .copy span{grid-area:1/2;font-size:inherit;text-align:left}
          .copy:not(.done) .success,.done .normal{visibility:hidden}
          [role=status]:empty,.done + [role=status]{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
          section button{flex:none;white-space:nowrap}
          section{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:8px 0}
          input{min-width:0;box-sizing:border-box;width:100%;min-height:44px;font-size:max(16px,1rem);flex:1 1 9rem;padding:8px;border:1px solid currentColor}
          [hidden]{display:none}span{font-size:max(13px,.8125rem);line-height:1.35}svg{width:16px;height:16px;stroke:currentColor;stroke-width:1.7;fill:none}
        </style>
        <div>
          <button type="button" hidden><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 16V3m-5 5 5-5 5 5M4 13v8h16v-8"/></svg>Share</button>
          <button type="button" class="copy" aria-label="Copy link"><svg class="normal" aria-hidden="true" viewBox="0 0 24 24"><rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15 5V3H3v12h2"/></svg>
            <span class="normal">Copy link</span>
            <svg class="success" aria-hidden="true" viewBox="0 0 24 24"><path d="m4 12 5 5L20 6"/></svg>
            <span class="success">Copied</span>
          </button>
          <span role="status"></span>
        </div>
        <section hidden>
          <input aria-label="Product link" readonly>
          <button type="button" aria-label="Done copying link">Done</button>
        </section>`
      const [share,copy] = root.querySelectorAll('button')
      const status = root.querySelector('[role=status]')
      const field = root.querySelector('input')
      const manual = root.querySelector('section')
      // A tap can collapse the automatic selection on touch screens.
      field.addEventListener('click', () => {
        if (field.selectionStart === field.selectionEnd) field.select()
      })
      share.hidden = typeof navigator.share !== 'function'
      let resetTimer, action = 0
      const clearFeedback = () => {
        clearTimeout(resetTimer)
        copy.classList.remove('done')
        status.textContent = ''
      }
      const dismiss = () => {
        action++
        manual.hidden = true
        clearFeedback()
        copy.focus()
      }
      manual.querySelector('button').onclick = dismiss
      root.addEventListener('keydown', e => {
        if (e.key !== 'Escape' || manual.hidden) return
        e.preventDefault()
        e.stopPropagation()
        dismiss()
      })
      share.onclick = async () => {
        const request = ++action
        clearFeedback()
        manual.hidden = true
        try {
          await navigator.share({title: document.title, url: link.href})
          record('share')
        } catch (e) {
          if (request === action && e.name !== 'AbortError') status.textContent = 'Use Copy link instead.'
        }
      }
      copy.onclick = async () => {
        const startFocus = root.activeElement || document.activeElement
        const request = ++action
        clearFeedback()
        try {
          await navigator.clipboard.writeText(link.href)
          if (request !== action) return
          manual.hidden = true
          copy.classList.add('done')
          status.textContent = 'Link copied'
          resetTimer = setTimeout(clearFeedback, 2500)
          record('copy')
        } catch {
          if (request !== action) return
          // A delayed permission denial must not pull focus back from another control.
          if (!this.isConnected || (root.activeElement || document.activeElement) !== startFocus) return
          field.value = link.href
          manual.hidden = false
          status.textContent = 'Copy the selected link, then choose Done.'
          field.focus()
          field.select()
          const bounds = manual.getBoundingClientRect()
          if (bounds.bottom > window.innerHeight - 120 || bounds.top < 96) {
            manual.scrollIntoView({block: 'center', behavior: 'instant'})
          }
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
