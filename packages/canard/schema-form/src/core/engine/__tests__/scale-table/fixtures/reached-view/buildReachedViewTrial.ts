import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { isAbsolute, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

import { rolldown } from 'rolldown';

import type { measureReachedView } from './measureReachedView';

/**
 * Bundle measurement using test-only observation around the actual producers.
 * @param baseline - Optional selected 2a source archive for paired measurement
 * @returns A runner sharing its armed counters with the bundled engine
 */
export async function buildReachedViewTrial(baseline?: string): Promise<typeof measureReachedView> {
  const settle = fileURLToPath(new URL('../../../../settle', import.meta.url));
  const packageRoot = fileURLToPath(new URL('../../../../../../../', import.meta.url));
  const runner = fileURLToPath(new URL('./measureReachedView.ts', import.meta.url));
  const state = fileURLToPath(new URL('./reachedViewTrialState.ts', import.meta.url));
  const virtual = '\0reached-view-trial';
  const bundle = await rolldown({
    input: virtual,
    platform: 'node',
    tsconfig: join(packageRoot, 'tsconfig.json'),
    external: (id) => id !== virtual && !id.startsWith('@/') &&
      !id.startsWith('.') && !isAbsolute(id),
    plugins: [{
      name: 'reached-view-trial',
      resolveId: (id) => id === virtual ? virtual : undefined,
      load(id) {
        if (id === virtual)
          return `import { measureReachedView } from ${JSON.stringify(runner)}; register(measureReachedView);`;
        const path = relative(settle, id);
        return baseline && !path.startsWith('..') && !isAbsolute(path)
          ? readFileSync(join(baseline, path), 'utf8') : undefined;
      },
      transform(code, id) {
        const file = relative(settle, id);
        let observed = code;
        const replace = (anchor: string, next: string) => {
          if (observed.split(anchor).length !== 2)
            throw new Error(`Expected one reached-view probe in ${file}: ${anchor}`);
          observed = observed.replace(anchor, () => next);
        };
        if (file === 'solve/utils/view/takeProjectedReading.ts') {
          replace('return pending.pop();', `
            if (reachedViewTrialState.current && pending.length)
              reachedViewTrialState.current.pops++;
            return pending.pop();`);
        } else if (file === 'solve/utils/view/collectSolvedView.ts') {
          replace('field: children[index],', `
            field: ((child) => {
              const counts = reachedViewTrialState.current;
              if (counts) {
                counts.traversalOpens++;
                if (!reachedViewTrialState.reached.some((path) =>
                  child.source.path.slice(0, path.length).every((part, offset) =>
                    part === path[offset]))) counts.unchangedSiblings++;
              }
              return child;
            })(children[index]),`);
          if (!baseline) replace('const child = direct.childAt(position);', `
            const child = direct.childAt(position);
            if (child && reachedViewTrialState.current) {
              reachedViewTrialState.current.traversalOpens++;
              if (!reachedViewTrialState.reached.some((path) =>
                child.source.path.slice(0, path.length).every((part, offset) =>
                  part === path[offset])))
                reachedViewTrialState.current.unchangedSiblings++;
            }`);
        } else if (file === 'solve/utils/projection/candidate/rows/CheckpointRows.ts') {
          replace('this.__changesOrder__ = true;', `
            if (reachedViewTrialState.current && PublicationDirectory.position(cell) !== undefined)
              reachedViewTrialState.current.shiftedRows++;
            this.__changesOrder__ = true;`);
          if (!baseline) replace('this.__liveCount__ = end;', `
            if (reachedViewTrialState.current) {
              reachedViewTrialState.current.borrowedRuns++;
              reachedViewTrialState.current.borrowedRows += end - start;
            }
            this.__liveCount__ = end;`);
        } else if (file === 'solve/utils/view/utils/readBorrowedPublishedField.ts') {
          replace('const pointer = prior.context.dataPath;', `
            if (reachedViewTrialState.current) reachedViewTrialState.current.borrowedReadingChecks++;
            const pointer = prior.context.dataPath;`);
          replace('const activeGatedBranches = readActiveGatedBranches(field.selected);', `
            if (reachedViewTrialState.current) reachedViewTrialState.current.reboundReadings++;
            const activeGatedBranches = readActiveGatedBranches(field.selected);`);
        } else if (file === 'solve/utils/view/CheckpointReadings.ts' && !baseline) {
          replace('const rebound = ordinal === undefined ? undefined : pending.read(reading, ordinal, this, local);', `
            const rebound = (() => {
              reachedViewTrialState.observationDepth++;
              try { return ordinal === undefined ? undefined : pending.read(reading, ordinal, this, local); }
              finally { reachedViewTrialState.observationDepth--; }
            })();`);
        } else if (file === 'solve/utils/graph/settleLayout.ts') {
          replace("queue.enqueue(ordinal, predecessor ? 'source or key journal' : 'no completed predecessor');", `{
            if (reachedViewTrialState.current) reachedViewTrialState.current.fullEnqueue++;
            queue.enqueue(ordinal, predecessor ? 'source or key journal' : 'no completed predecessor');
          }`);
        } else if (file === 'solve/utils/projection/candidate/rows/CandidateProjection.ts') {
          replace('this.mark(source.path, true);', `{
            if (reachedViewTrialState.current) reachedViewTrialState.current.openingSlotChecks++;
            this.mark(source.path, true);
          }`);
          replace('for (const slot of input.terminalSources?.keys() ?? []) {', `
            for (const slot of input.terminalSources?.keys() ?? []) {
              if (reachedViewTrialState.current) reachedViewTrialState.current.terminalSlotChecks++;`);
        } else if (file === 'solve/utils/projection/candidate/children/replayCandidateChildren.ts') {
          replace('for (const token of Object.keys(previous ?? {}))', `
            if (reachedViewTrialState.current)
              reachedViewTrialState.current.replacedContainerKeyChecks +=
                Object.keys(previous ?? {}).length + Object.keys(object ?? {}).length;
            for (const token of Object.keys(previous ?? {}))`);
          replace('if (arraySupplyChanged && Array.isArray(before.array))', `
            if (arraySupplyChanged && reachedViewTrialState.current)
              reachedViewTrialState.current.replacedContainerKeyChecks +=
                (before.array?.length ?? 0) + (array?.length ?? 0);
            if (arraySupplyChanged && Array.isArray(before.array))`);
        } else if (file === 'operation/utils/budget/recordEvaluations.ts') {
          replace('if (error === undefined) {', `
            if (error === undefined) {
              if (reachedViewTrialState.current) reachedViewTrialState.current.successChecks++;`);
        } else if (file === 'solve/utils/projection/assembleFieldProjection.ts') {
          replace('Array.from(contributions.fields(), readChild)', `
            Array.from(contributions.fields(), (child) => {
              if (reachedViewTrialState.current && reachedViewTrialState.nativeDepth)
                reachedViewTrialState.current.nativeOutputOpens++;
              return readChild(child);
            })`);
          replace('const buildBranchValue = () =>\n', `
            const buildBranchValue = () => {
              reachedViewTrialState.nativeDepth++;
              try { return (\n`);
          replace(': shape.value;\n  const terminalSource', `
              : shape.value);
              } finally { reachedViewTrialState.nativeDepth--; }
            };
          const terminalSource`);
          replace('const field = contributions.at(ordinal)?.field;', `
            const field = contributions.at(ordinal)?.field;
            if (field && reachedViewTrialState.current) {
              if (reachedViewTrialState.nativeDepth) reachedViewTrialState.current.nativeOutputOpens++;
              else if (reachedViewTrialState.observationDepth) reachedViewTrialState.current.observationChildOpens++;
            }`);
        } else if (file === 'solve/utils/projection/recipes/PageContributions.ts') {
          replace('const contribution = edited ?? this.__read__(ordinal);', `
            const contribution = edited ?? this.__read__(ordinal);
            if (contribution && !edited && reachedViewTrialState.current && reachedViewTrialState.nativeDepth)
              reachedViewTrialState.current.nativePagedOpens++;`);
        } else return undefined;
        return `import { reachedViewTrialState } from ${JSON.stringify(state)};\n${observed}`;
      },
    }],
  });
  try {
    const output = await bundle.generate({ format: 'cjs', codeSplitting: false });
    const chunk = output.output[0];
    if (chunk?.type !== 'chunk') throw new Error('Missing reached-view bundle');
    let measure: typeof measureReachedView | undefined;
    new Function('require', 'register', chunk.code)(
      createRequire(import.meta.url),
      (run: typeof measureReachedView) => { measure = run; },
    );
    if (!measure) throw new Error('Missing reached-view trial runner');
    return measure;
  } finally {
    await bundle.close();
  }
}
