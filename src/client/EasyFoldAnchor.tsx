/**
 * Zero-size anchor entry in the frame-wide `shell.overlay` layer (the layer
 * is click-through; this entry takes no space and reads no props). It owns
 * the easy-fold DOM behavior: capture-phase click/keyboard listeners detect
 * folds of expanded Think disclosures and, once the collapsed DOM commits,
 * pull the conversation scrollport back so the folded row tops the viewport —
 * the spot the pinned (sticky) row occupied before the fold. A fold of a row
 * already inside the viewport stays exactly in place.
 *
 * All DOM access derives from this entry's own rendered node (ownerDocument),
 * never from a global; both listeners are removed on unmount.
 */
import { useEffect, useRef } from 'react'
import type { ReactElement } from 'react'

/** Poll patience in animation frames for the product's React commit after a fold. */
const POLL_FRAMES = 8

/** Row-above-viewport threshold in px below which the fold pulls the scrollport back. */
const STICK_RESIDUAL = -1

/**
 * The active conversation scrollport, or null while no conversation is mounted.
 * @param doc - the anchor entry's own document.
 * @returns the scrollport element, or null.
 */
function scrollportOf(doc: Document): HTMLElement | null {
  return doc.querySelector<HTMLElement>('[data-conversation-scroll]')
}

/**
 * Render the invisible listener carrier and own the fold-scroll compensation.
 * @param _props - the standard overlay props share (unused: this entry reads
 * nothing from the frame and writes nothing through React).
 * @returns the invisible anchor element.
 */
export function EasyFoldAnchor(_props?: Record<string, unknown>): ReactElement {
  const anchorRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const anchor = anchorRef.current
    /* v8 ignore next -- ref-null guard: the effect runs after the anchor node commits. */
    if (anchor === null) return
    const doc = anchor.ownerDocument
    const win = doc.defaultView
    /* v8 ignore next -- guard: a rendered document always exposes its view. */
    if (win === null) return
    let disposed = false

    const fixCollapseScroll = (target: Element): void => {
      const think = target.closest<HTMLElement>('[data-variant="think"]')
      if (think === null) return
      const row = target.closest<HTMLElement>('[data-disclosure-row]')
      if (row === null) return
      // A still-collapsed Think is expanding on this gesture; nothing to correct.
      if (think.querySelector('[data-open]') === null) return
      // The product's React commit lands after this listener; poll a few
      // frames until the disclosure drops its data-open, then measure once.
      const poll = (frames: number): void => {
        if (disposed || frames <= 0) return
        const scrollport = scrollportOf(doc)
        if (scrollport === null) return
        if (think.querySelector('[data-open]') !== null) {
          win.requestAnimationFrame(() => { poll(frames - 1) })
          return
        }
        // Sticky released: the row now sits at its natural position. When that
        // is above the viewport (a pinned row folded), pull the scrollport back
        // so the row tops the viewport — the pinned row's spot before the fold.
        const residual = row.getBoundingClientRect().top - scrollport.getBoundingClientRect().top
        if (residual < STICK_RESIDUAL) scrollport.scrollTop += residual
      }
      win.requestAnimationFrame(() => { poll(POLL_FRAMES) })
    }

    const onClick = (event: Event): void => {
      const target = event.target
      if (target instanceof Element) fixCollapseScroll(target)
    }
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Enter' && event.key !== ' ') return
      const target = event.target
      if (target instanceof Element) fixCollapseScroll(target)
    }

    doc.addEventListener('click', onClick, true)
    doc.addEventListener('keydown', onKeyDown, true)
    return () => {
      disposed = true
      doc.removeEventListener('click', onClick, true)
      doc.removeEventListener('keydown', onKeyDown, true)
    }
  }, [])

  return (
    <div
      ref={anchorRef}
      style={{
        position: 'fixed',
        width: 0,
        height: 0,
        overflow: 'hidden',
        pointerEvents: 'none',
      }}
    />
  )
}
