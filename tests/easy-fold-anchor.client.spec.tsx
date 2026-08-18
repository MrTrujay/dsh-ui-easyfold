// @vitest-environment jsdom
/**
 * EasyFoldAnchor behavior: fold-scroll compensation over the dsh Web chat
 * DOM contract. Renders the zero-size anchor against a hand-built scrollport
 * and Think disclosure, dispatches gestures, then asserts what the user
 * sees — the scrollport position — after the poll settles. Frame callbacks
 * are stubbed so the poll patience is exercised deterministically.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render } from '@testing-library/react'
import { EasyFoldAnchor } from '../src/client/EasyFoldAnchor.tsx'

let nextAnimationFrameId = 1
let animationFrames = new Map<number, FrameRequestCallback>()

function flushAnimationFrames(count: number): void {
  for (let index = 0; index < count; index += 1) {
    const callbacks = [...animationFrames.values()]
    animationFrames.clear()
    for (const callback of callbacks) callback(index)
  }
}

beforeEach(() => {
  nextAnimationFrameId = 1
  animationFrames = new Map()
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    const id = nextAnimationFrameId
    nextAnimationFrameId += 1
    animationFrames.set(id, callback)
    return id
  })
  vi.stubGlobal('cancelAnimationFrame', (id: number) => {
    animationFrames.delete(id)
  })
  document.body.innerHTML = ''
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

interface Rect {
  top: number
}

/** A zero-area rect stub; only `top` participates in the compensation math. */
function rectOf(top: number): () => Rect {
  return () => ({
    top,
    left: 0,
    right: 0,
    bottom: 0,
    width: 0,
    height: 0,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  })
}

/** Mount the anchor and hand-built chat DOM; returns the live elements. */
function mountScene() {
  const scrollport = document.createElement('div')
  scrollport.dataset.conversationScroll = ''
  const think = document.createElement('div')
  think.dataset.variant = 'think'
  const disclosure = document.createElement('div')
  disclosure.dataset.open = 'true'
  const row = document.createElement('div')
  row.dataset.disclosureRow = ''
  disclosure.append(row)
  think.append(disclosure)
  scrollport.append(think)
  document.body.append(scrollport)
  return { scrollport, think, disclosure, row }
}

describe('EasyFoldAnchor', () => {
  it('pulls the scrollport back to the folded row after a pinned fold', () => {
    const { scrollport, disclosure, row } = mountScene()
    Object.defineProperty(scrollport, 'getBoundingClientRect', { value: rectOf(60) })
    // The pinned row's natural position after folding: above the viewport top.
    Object.defineProperty(row, 'getBoundingClientRect', { value: rectOf(-260) })
    render(<EasyFoldAnchor />)

    fireEvent.click(row)
    // The product's React commit lands after our listener: the disclosure drops
    // its data-open and the row returns to its natural position.
    disclosure.removeAttribute('data-open')
    flushAnimationFrames(1)

    expect(scrollport.scrollTop).toBe(-320)
  })

  it('leaves a fold inside the viewport exactly in place', () => {
    const { scrollport, disclosure, row } = mountScene()
    Object.defineProperty(scrollport, 'getBoundingClientRect', { value: rectOf(60) })
    Object.defineProperty(row, 'getBoundingClientRect', { value: rectOf(160) })
    render(<EasyFoldAnchor />)

    fireEvent.click(row)
    disclosure.removeAttribute('data-open')
    flushAnimationFrames(1)

    expect(scrollport.scrollTop).toBe(0)
  })

  it('corrects a keyboard fold on the disclosure row', () => {
    const { scrollport, disclosure, row } = mountScene()
    Object.defineProperty(scrollport, 'getBoundingClientRect', { value: rectOf(60) })
    Object.defineProperty(row, 'getBoundingClientRect', { value: rectOf(-260) })
    render(<EasyFoldAnchor />)

    fireEvent.keyDown(row, { key: 'Enter' })
    disclosure.removeAttribute('data-open')
    flushAnimationFrames(1)

    expect(scrollport.scrollTop).toBe(-320)
  })

  it('ignores non-activating keys', () => {
    const { scrollport, disclosure, row } = mountScene()
    render(<EasyFoldAnchor />)

    fireEvent.keyDown(row, { key: 'a' })
    disclosure.removeAttribute('data-open')
    flushAnimationFrames(1)

    expect(scrollport.scrollTop).toBe(0)
  })

  it('ignores a gesture on an already-collapsed disclosure', () => {
    const { scrollport, disclosure, row } = mountScene()
    disclosure.removeAttribute('data-open')
    render(<EasyFoldAnchor />)

    fireEvent.click(row)
    flushAnimationFrames(1)

    expect(scrollport.scrollTop).toBe(0)
  })

  it('ignores clicks outside a Think disclosure', () => {
    const { scrollport } = mountScene()
    const outside = document.createElement('button')
    document.body.append(outside)
    render(<EasyFoldAnchor />)

    fireEvent.click(outside)
    flushAnimationFrames(1)

    expect(scrollport.scrollTop).toBe(0)
  })

  it('ignores a click inside the Think body but outside the fold row', () => {
    const { scrollport, disclosure, think } = mountScene()
    const body = document.createElement('div')
    think.append(body)
    render(<EasyFoldAnchor />)

    fireEvent.click(body)
    disclosure.removeAttribute('data-open')
    flushAnimationFrames(1)

    expect(scrollport.scrollTop).toBe(0)
  })

  it('ignores a gesture whose target is not an element', () => {
    const { scrollport } = mountScene()
    render(<EasyFoldAnchor />)

    document.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
    flushAnimationFrames(1)

    expect(scrollport.scrollTop).toBe(0)
  })

  it('gives up after the poll patience expires without a commit', () => {
    const { scrollport, row } = mountScene()
    Object.defineProperty(scrollport, 'getBoundingClientRect', { value: rectOf(60) })
    Object.defineProperty(row, 'getBoundingClientRect', { value: rectOf(-260) })
    render(<EasyFoldAnchor />)

    fireEvent.click(row)
    // The disclosure never collapses (no commit): the poll re-queues until
    // POLL_FRAMES frames pass, then stops without touching the scrollport.
    flushAnimationFrames(10)

    expect(scrollport.scrollTop).toBe(0)
  })

  it('skips the correction when the scrollport is gone by commit time', () => {
    const { scrollport, disclosure, row } = mountScene()
    Object.defineProperty(scrollport, 'getBoundingClientRect', { value: rectOf(60) })
    Object.defineProperty(row, 'getBoundingClientRect', { value: rectOf(-260) })
    render(<EasyFoldAnchor />)

    fireEvent.click(row)
    disclosure.removeAttribute('data-open')
    scrollport.remove()
    flushAnimationFrames(1)

    expect(scrollport.scrollTop).toBe(0)
  })

  it('drops a queued correction and its listeners on unmount', () => {
    const { scrollport, disclosure, row } = mountScene()
    Object.defineProperty(scrollport, 'getBoundingClientRect', { value: rectOf(60) })
    Object.defineProperty(row, 'getBoundingClientRect', { value: rectOf(-260) })
    const view = render(<EasyFoldAnchor />)

    fireEvent.click(row)
    disclosure.removeAttribute('data-open')
    view.unmount()
    flushAnimationFrames(1)

    expect(scrollport.scrollTop).toBe(0)
    // Listeners are gone: a later gesture reaches no compensation.
    fireEvent.click(row)
    flushAnimationFrames(1)
    expect(scrollport.scrollTop).toBe(0)
  })
})
