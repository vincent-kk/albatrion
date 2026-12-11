// Probe 6: the Vite resolver doing what p5/hook.mjs does, for Vitest. The specifier './entries' of settle/index.ts
// resolves to p6/router.mts (the routing entries); two product modules resolve to the behaviour-preserving copies
// under p5/replaced/ (markAutomaticSources: prefix lookup; getTemplateKey: single-input path), whose own relative
// imports resolve from the original module's location. The three identity comparisons of p5/replaced/ are NOT
// replaced here: identity equals the structural comparison only on endpoints the core published (probe 5b, rule 2a),
// and with routing the same modules also serve the product's roots.
import type { Plugin } from 'vite';

const HERE = '/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge/core-m1';
const ROUTER = '/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge/harness/router.mts';
const REPLACED: [string, string][] = [
  ['/src/core/engine/settle/publish/utils/delivery/markAutomaticSources.ts', `${HERE}/p5/replaced/markAutomaticSources.mts`],
  ['/src/core/engine/blueprint/buildNodes/utils/references/getTemplateKey.ts', `${HERE}/p5/replaced/getTemplateKey.mts`],
  // Probe 6d: input refresh screens over a core root's state; a product root runs the original (imported by the
  // replacement under its absolute path, which resolves to the original for that importer only).
  ...(process.env.P1_ARM === 'old' ? [['/src/core/engine/settle/publish/utils/delivery/compareDeliveryEmissions.ts', `${HERE}/p5/replaced/compareDeliveryEmissions.mts`] as [string, string]] : []),
];
// Payment 1b, the new arm: the contract path's own module at the product path (the new publisher's E7 unit, which
// keeps the product's decision for product roots). Its imports resolve from its own location.
const OWN: [string, string][] = process.env.P1_ARM === 'old' ? [] : [
  ['/src/core/engine/settle/publish/utils/delivery/compareDeliveryEmissions.ts', '/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge/settle/publish/utils/delivery/compareDeliveryEmissions.ts'],
];

export function coreRoute(): Plugin {
  const originalOf = new Map<string, string>();
  return {
    name: 'probe-core-6-route',
    enforce: 'pre',
    async resolveId(source, importer, options) {
      if (!importer) return null;
      const clean = importer.split('?')[0];
      if (source === './entries' && clean.endsWith('/src/core/engine/settle/index.ts')) return ROUTER;
      const original = originalOf.get(clean);
      const resolved = await this.resolve(source, original ?? importer, { ...options, skipSelf: true });
      if (!resolved) return null;
      const id = resolved.id.split('?')[0];
      // Probe 6b, item 0: every other import of the entries module (tests importing settle/entries directly) gets the
      // router too, so no root is mounted or driven past the route; the router's own absolute import stays the product's.
      if (id.endsWith('/src/core/engine/settle/entries/index.ts') && clean !== ROUTER) return ROUTER;
      const own = OWN.find(([suffix]) => id.endsWith(suffix));
      if (own && clean !== own[1]) return own[1];
      const hit = REPLACED.find(([suffix]) => id.endsWith(suffix));
      if (hit && clean !== hit[1]) {
        originalOf.set(hit[1], id);
        return hit[1];
      }
      return original ? resolved : null;
    },
  };
}
