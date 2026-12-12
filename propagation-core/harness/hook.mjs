// Resolve hook (core arm only): the product's settle/index.ts imports './entries'; that one module is replaced by
// p5/entries.mts. Probe 5b also replaces three product modules by copies under p5/replaced/ (one comparison each, see
// p5/replaced/sameIdentity.ts); a copy's own imports resolve as if from the original module's location.
const ENTRIES = new URL('./router.mts', import.meta.url).href;
const REPLACED = new URL('../core-m1/p5/replaced/', import.meta.url).href;
const MODULES = [
  '/src/core/engine/write/utils/chain/exitFieldNodeChain.ts',
  '/src/core/engine/settle/publish/utils/events/queueValueEvent.ts',
  '/src/core/engine/settle/publish/utils/readings/hasChangedEndpointValue.ts',
  '/src/core/engine/settle/publish/utils/delivery/markAutomaticSources.ts',
  // Probe 5c R4 (item 2b): the template key's single-input path.
  '/src/core/engine/blueprint/buildNodes/utils/references/getTemplateKey.ts',
];
// Payment 1b: harness/compareDeliveryEmissions.mts at the product module's path (product roots keep the product's).
const OWN = new URL('./compareDeliveryEmissions.mts', import.meta.url).href;
// Unit XE5: harness/loadOriginal/readMountedLoadOriginal.mts at the product reader's path (it asks the engine for a
// root bound to it and runs the product's own reader otherwise).
const LOAD_ORIGINAL = new URL('./loadOriginal/readMountedLoadOriginal.mts', import.meta.url).href;
const originalOf = new Map();
export async function resolve(specifier, context, next) {
  const parent = context.parentURL && originalOf.get(context.parentURL);
  const result = await next(specifier, parent ? { ...context, parentURL: parent } : context);
  if (result.url.endsWith('/src/core/engine/settle/publish/utils/delivery/compareDeliveryEmissions.ts') && context.parentURL !== OWN)
    return { ...result, url: OWN, shortCircuit: true };
  if (result.url.endsWith('/src/core/engine/settle/publish/utils/readings/readMountedLoadOriginal.ts') && context.parentURL !== LOAD_ORIGINAL)
    return { ...result, url: LOAD_ORIGINAL, shortCircuit: true };
  if (result.url.endsWith('/src/core/engine/settle/entries/index.ts') && context.parentURL && context.parentURL.endsWith('/src/core/engine/settle/index.ts'))
    return { ...result, url: ENTRIES, shortCircuit: true };
  const module = MODULES.find((m) => result.url.endsWith(m));
  if (module) {
    const url = REPLACED + module.split('/').pop().replace(/\.ts$/, '.mts');
    originalOf.set(url, result.url);
    return { ...result, url, shortCircuit: true };
  }
  return result;
}
