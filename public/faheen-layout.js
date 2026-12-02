(() => {
  // Faheen renders into a shadow root. An adopted stylesheet survives open/close renders.
  const apply = () => {
    const root = document.querySelector('[data-faheen]')?.shadowRoot
    if (!root) return false
    if (!('adoptedStyleSheets' in root)) return true

    const layout = new CSSStyleSheet()
    layout.replaceSync(`
      @media (max-width: 959px) {
        .right .launcher {
          right: 12px;
          bottom: calc(12px + var(--leadcard-chat-nav, 0px) + env(safe-area-inset-bottom));
        }
        .right .panel {
          inset: auto 12px calc(84px + var(--leadcard-chat-nav, 0px) + env(safe-area-inset-bottom)) auto;
          width: min(380px, calc(100vw - 24px));
          height: min(620px, calc(100dvh - 96px - var(--leadcard-chat-nav, 0px) - env(safe-area-inset-bottom)));
          border-radius: 16px;
        }
      }
    `)
    root.adoptedStyleSheets = [...root.adoptedStyleSheets, layout]
    return true
  }

  if (!apply()) {
    const embed = document.querySelector('script[src="https://mariamparvez.github.io/Faheen/widget.js"]')
    embed?.addEventListener('load', apply, { once: true })
  }
})()
