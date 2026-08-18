/**
 * Easy-fold plugin, node half.
 *
 * Deliberately empty. Both shipped behaviors are browser-side presentation:
 * the sticky Think fold row is a global stylesheet and the fold scroll
 * compensation is a DOM listener owned by the client-half overlay entry.
 * Nothing here reaches the host registries — no services, tools, or events.
 */

/** Host plugin body — this package contributes no host services or tools. */
export function apply(): void {}
