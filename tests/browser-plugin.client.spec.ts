/**
 * apply wiring against a minimal fake slot registry: EasyFoldAnchor
 * registered as the `easyfold` entry of the frame-wide shell.overlay slot,
 * and the register disposer removes it (standing in for the host's unload
 * cascade). Component behavior is covered in easy-fold-anchor.client.spec.tsx.
 */
import { describe, expect, it, vi } from 'vitest'
import { EasyFoldAnchor } from '../src/client/EasyFoldAnchor.tsx'
import { apply, inject } from '../src/client/index.ts'
import type { SlotRegistryFace } from '../src/client/index.ts'

interface FakeEntry {
  options: { name: string; id?: string; order?: number }
  component: unknown
}

function bench() {
  const entries = new Map<string, FakeEntry[]>()
  let injectedCallback: (() => (() => void)) | undefined
  const register = vi.fn((options: { name: string; id?: string; order?: number }, component: unknown) => {
    const entry: FakeEntry = { options, component }
    const list = entries.get(options.name) ?? []
    list.push(entry)
    entries.set(options.name, list)
    return () => {
      entries.set(options.name, (entries.get(options.name) ?? []).filter(candidate => candidate !== entry))
    }
  })
  const inject = vi.fn((_key: string, callback: () => (() => void)) => {
    injectedCallback = callback
    return () => {}
  })
  const slots: SlotRegistryFace = { register, inject }
  return { ctx: { slots }, entries, inject, injectedCallback: () => injectedCallback }
}

describe('apply', () => {
  it('declares the services it binds', () => {
    expect(inject).toEqual(['slots'])
  })

  it('registers the easyfold entry through the overlay slot injection', () => {
    const { ctx, entries, inject, injectedCallback } = bench()
    apply(ctx)
    expect(inject).toHaveBeenCalledWith('shell.overlay', expect.any(Function))
    const callback = injectedCallback()
    if (callback === undefined) throw new Error('apply never installed the slot injection')
    callback()
    const list = entries.get('shell.overlay') ?? []
    expect(list).toHaveLength(1)
    expect(list[0]?.component).toBe(EasyFoldAnchor)
    expect(list[0]?.options).toEqual({ name: 'shell.overlay', id: 'easyfold', order: 31 })
  })

  it('disposal of the registration removes the entry', () => {
    const { ctx, entries, injectedCallback } = bench()
    apply(ctx)
    const callback = injectedCallback()
    if (callback === undefined) throw new Error('apply never installed the slot injection')
    const disposer = callback()
    expect(disposer).toBeTypeOf('function')
    expect(entries.get('shell.overlay') ?? []).toHaveLength(1)
    disposer()
    expect(entries.get('shell.overlay') ?? []).toHaveLength(0)
  })
})
