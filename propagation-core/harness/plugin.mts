// Probe 6: the Vite resolver doing what p5/hook.mjs does, for Vitest. The specifier './entries' of settle/index.ts
// resolves to p6/router.mts (the routing entries); two product modules resolve to the behaviour-preserving copies
// under p5/replaced/ (markAutomaticSources: prefix lookup; getTemplateKey: single-input path), whose own relative
// imports resolve from the original module's location. The three identity comparisons of p5/replaced/ are NOT
// replaced here: identity equals the structural comparison only on endpoints the core published (probe 5b, rule 2a),
// and with routing the same modules also serve the product's roots.
import type { Plugin } from 'vite';

const HERE = '/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15/core-m1';
const ROUTER = '/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15/harness/router.mts';
const REPLACED: [string, string][] = [
  ['/src/core/engine/settle/publish/utils/delivery/markAutomaticSources.ts', `${HERE}/p5/replaced/markAutomaticSources.mts`],
  ['/src/core/engine/blueprint/buildNodes/utils/references/getTemplateKey.ts', `${HERE}/p5/replaced/getTemplateKey.mts`],
  // Probe 6d: input refresh screens over a core root's state; a product root runs the original (imported by the
  // replacement under its absolute path, which resolves to the original for that importer only).
  ...(process.env.P1_ARM === 'old' ? [['/src/core/engine/settle/publish/utils/delivery/compareDeliveryEmissions.ts', `${HERE}/p5/replaced/compareDeliveryEmissions.mts`] as [string, string]] : []),
];
// Payment 1b, the new arm: harness/compareDeliveryEmissions.mts at the product path (it picks the refresh decision of
// the publisher serving each root). Its imports resolve from its own location.
// Unit H2, the new arm: the product's reference follower resolves to harness/follow/followStepReference.mts (the product
// follower for product roots, the contract follower for the new engine's), and the copy's attachEngineBinding to the
// wrapper that follows each attached engine's `operate`. Each replacement imports its original under the absolute path.
const OWN: [string, string][] = process.env.P1_ARM === 'old' ? [] : [
  ['/src/core/engine/settle/publish/utils/delivery/compareDeliveryEmissions.ts', '/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15/harness/compareDeliveryEmissions.mts'],
  ['/src/core/engine/settle/__tests__/fixtures/followStepReference.ts', '/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15/harness/follow/followStepReference.mts'],
  ['/step-engine/arr-merge15/settle/entries/utils/state/attachEngineBinding.ts', '/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15/harness/follow/attachEngineBinding.mts'],
  // Unit XE5: the product's reader of a record's load original asks the engine for a root bound to it.
  ['/src/core/engine/settle/publish/utils/readings/readMountedLoadOriginal.ts', '/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15/harness/loadOriginal/readMountedLoadOriginal.mts'],
  // Unit H3: the two product fixtures that read the settlement state, answered from the contract for new-engine roots.
  ['/src/core/engine/__tests__/fixtures/readEngineSettlement.ts', '/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15/harness/contractReadings/readEngineSettlement.mts'],
  ['/src/core/engine/__tests__/fixtures/readEngineCheckpoint.ts', '/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15/harness/contractReadings/readEngineCheckpoint.mts'],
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
