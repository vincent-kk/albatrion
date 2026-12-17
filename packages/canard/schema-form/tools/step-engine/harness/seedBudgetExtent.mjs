import { existsSync } from 'node:fs';
import { registerHooks } from 'node:module';

const target = new URL('../../../src/core/engine/processes/calculate/processes/settle/solve/utils/flushLayoutProposals/utils/refuseExhaustedExtent.ts', import.meta.url).href;

for (const path of [target])
  if (!existsSync(new URL(path))) throw new Error(`The probe lost its target ${path}`);

registerHooks({
  load(url, context, next) {
    const loaded = next(url, context);
    if (url !== target) return loaded;
    const source = typeof loaded.source === 'string'
      ? loaded.source : Buffer.from(loaded.source).toString();
    const anchor = /const injectionState\s*=\s*state\.injections!?;/g;
    if ([...source.matchAll(anchor)].length !== 1)
      throw new Error('Expected one native array extent budget ledger');
    return {
      ...loaded,
      source: source.replace(anchor, '$& if (globalThis[Symbol.for("budgetExtentSeed")]) (injectionState.extentChanges ??= new Map()).set(0, 64);'),
    };
  },
});
