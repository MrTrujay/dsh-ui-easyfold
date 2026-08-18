/**
 * Easy-fold plugin, browser half: one additive entry (`easyfold`) in the
 * frame-wide `shell.overlay` slot plus the module-level global stylesheet.
 * The entry owns the fold-scroll compensation; the stylesheet makes an
 * expanded Think disclosure row sticky inside the conversation scrollport.
 * Self-contained: only `react` is resolved at runtime, from the dsh Web
 * loader's platform module table.
 */
import './easy-fold.module.css'
import { EasyFoldAnchor } from './EasyFoldAnchor.tsx'

/** Structural face of the host slot registry this plugin consumes (runtime-provided). */
export interface SlotRegistryFace {
  inject(key: string, callback: () => (() => void) | Iterable<() => void>): () => void
  register(
    options: { name: string; id: string; order?: number },
    component: (props: Record<string, unknown>) => unknown,
  ): () => void
}

/** The client cordis context: the injected services this plugin uses. */
export interface EasyFoldClientContext {
  slots: SlotRegistryFace
}

/** Required services: the slot registry only. */
export const inject = ['slots']

/**
 * Client plugin body: register the easy-fold anchor into the frame-wide
 * overlay layer. The global stylesheet rides the module import above; the
 * client bundle loader injects the plugin-owned style tag and removes it on
 * unload.
 * @param ctx - client root context.
 */
export function apply(ctx: EasyFoldClientContext): void {
  ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'easyfold', order: 31 },
    EasyFoldAnchor,
  ))
}
