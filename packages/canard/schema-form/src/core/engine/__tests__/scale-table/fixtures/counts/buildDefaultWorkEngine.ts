import { createRequire } from 'node:module';
import { isAbsolute, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rolldown } from 'rolldown';

import { defaultWorkProbes } from './countDefaultWork';
import { instrumentSlotCopies } from './instrumentSlotCopies';
import type { measureDefaultScenario } from './measureDefaultScenario';

/** Scope the write-path observer to the protection copy, forwarding the original tuple verbatim. */
const protectionWriteSpy = `
function observeDefaultWrite(...args: Parameters<typeof writePath>) {
  const wasProtectionWrite = defaultMeasurement.isProtectionWrite;
  defaultMeasurement.isProtectionWrite = true;
  try {
    return writePath(...args);
  } finally {
    defaultMeasurement.isProtectionWrite = wasProtectionWrite;
  }
}
`;

/**
 * Build the source engine with probes confined to this test's in-memory module graph.
 * @returns A factory that isolates the source runner and its module state per cell
 */
export async function buildDefaultWorkEngine(): Promise<
  () => typeof measureDefaultScenario
> {
  const settle = fileURLToPath(new URL('../../../../settle', import.meta.url));
  const packageRoot = fileURLToPath(
    new URL('../../../../../../../', import.meta.url),
  );
  const measurement = fileURLToPath(
    new URL('./defaultWork.ts', import.meta.url),
  );
  const slotObserver = fileURLToPath(
    new URL('./observeSlotCopy.ts', import.meta.url),
  );
  const priorObserver = fileURLToPath(
    new URL('../observePriorLiveIterations.ts', import.meta.url),
  );
  const runner = fileURLToPath(
    new URL('./measureDefaultScenario.ts', import.meta.url),
  );
  const entry = '\0default-work-test-entry';
  const remaining = new Set(Object.keys(defaultWorkProbes));
  const bundle = await rolldown({
    input: entry,
    platform: 'node',
    tsconfig: join(packageRoot, 'tsconfig.json'),
    external: (id) =>
      id !== entry &&
      !id.startsWith('@/') &&
      !id.startsWith('.') &&
      !isAbsolute(id),
    plugins: [
      {
        name: 'default-work-observers',
        resolveId(id) {
          if (id === entry) return entry;
          return undefined;
        },
        load(id) {
          if (id === entry)
            return `import { measureDefaultScenario } from ${JSON.stringify(runner)};
                   register(measureDefaultScenario);`;
          return undefined;
        },
        transform(code, id) {
          const file = relative(settle, id).split(sep).join('/');
          const probes = defaultWorkProbes[file];
          if (!probes) return undefined;
          let observed = code;
          for (const [anchor, replacement] of probes) {
            const start = observed.indexOf(anchor);
            if (
              start < 0 ||
              observed.indexOf(anchor, start + anchor.length) >= 0
            )
              throw new Error(
                `Expected one probe anchor in ${file}: ${anchor}`,
              );
            observed = observed.replace(anchor, () => replacement);
          }
          remaining.delete(file);
          const observesSlots =
            file === 'solve/utils/projection/candidate/rows/CheckpointSlots.ts';
          if (observesSlots) observed = instrumentSlotCopies(observed);
          const writeSpy =
            file === 'operation/utils/load/recordDefaultProtection.ts'
              ? protectionWriteSpy
              : '';
          return {
            code: `import { defaultMeasurement } from ${JSON.stringify(measurement)};
                 ${observesSlots ? `import { observeSlotCopy } from ${JSON.stringify(slotObserver)};` : ''}
                 ${file === 'solve/utils/view/collectSolvedView.ts' ? `import { observePriorLiveIterations } from ${JSON.stringify(priorObserver)};` : ''}
                 ${observed}
                 ${writeSpy}`,
          };
        },
      },
    ],
  });
  try {
    const output = await bundle.generate({
      format: 'cjs',
      codeSplitting: false,
    });
    const [chunk] = output.output;
    if (chunk?.type !== 'chunk')
      throw new Error('Missing instrumented engine chunk');
    if (remaining.size)
      throw new Error(`Unloaded probes: ${[...remaining].join(', ')}`);
    const load = new Function('require', 'register', chunk.code);
    const require = createRequire(import.meta.url);
    return () => {
      let measure: typeof measureDefaultScenario | undefined;
      const register = (run: typeof measureDefaultScenario) => {
        if (typeof run !== 'function')
          throw new Error('Missing default scenario runner');
        measure = run;
      };
      load(require, register);
      if (!measure)
        throw new Error('Instrumented engine did not register its runner');
      return measure;
    };
  } finally {
    await bundle.close();
  }
}
