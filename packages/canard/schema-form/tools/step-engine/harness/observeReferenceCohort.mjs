import { existsSync } from 'node:fs';
import { registerHooks } from 'node:module';

const judge = new URL('./referenceCohortJudge.mts', import.meta.url).href;
const frontier = new URL('../../../src/core/engine/processes/settle/processes/propagation/solve/utils/flushLayoutProposals.ts', import.meta.url).href;
const defaults = new URL('../../../src/core/engine/processes/settle/processes/propagation/react/utils/fillWaitingDefaults/utils/installChargedDefault.ts', import.meta.url).href;
const injections = new URL('../../../src/core/engine/processes/settle/processes/propagation/react/utils/runFixedInjectLayer.ts', import.meta.url).href;

for (const path of [frontier, defaults, injections])
  if (!existsSync(new URL(path))) throw new Error(`The probe lost its target ${path}`);

registerHooks({
  resolve(specifier, context, next) {
    if (specifier === './judge.mts' && context.parentURL?.includes('/rec-' + 'search/check'))
      return { url: judge, shortCircuit: true };
    return next(specifier, context);
  },
  load(url, context, next) {
    const result = next(url, context);
    if (url !== frontier && url !== defaults && url !== injections) return result;
    const source = typeof result.source === 'string' ? result.source : Buffer.from(result.source).toString();
    const rejection = /if\s*\(\s*ADMISSION_REFUSED_KEY\s+in\s+admission\s*\)\s*\{/g;
    if ([...source.matchAll(rejection)].length !== 1) throw new Error('Expected the one refused layer exit');
    const observed = source.replace(rejection, '$& globalThis[Symbol.for("referenceCohortRefusal")]?.(admission.refused, form);');
    if (url === injections) return { ...result, source: observed };
    const anchor = url === frontier ? /\breturn\s+true(?=\s*[;}])/g : /fundSolveBirths\(form,\s*charge\)/g;
    if ([...source.matchAll(anchor)].length !== 1) throw new Error('Expected the one admitted frontier exit');
    const hook = url === frontier
      ? 'globalThis[Symbol.for("referenceCohortFrontier")]?.(requests.map(({path}) => formatReactionPath(path))); return true;'
      : 'fundSolveBirths(form, charge); globalThis[Symbol.for("referenceCohortDefault")]?.(sourcePath)';
    return { ...result, source: observed.replace(anchor, hook) };
  },
});
