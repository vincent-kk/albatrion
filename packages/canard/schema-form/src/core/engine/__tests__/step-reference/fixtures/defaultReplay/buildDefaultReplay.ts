import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rolldown } from 'rolldown';

import { observeOperationReplay } from './observeOperationReplay';
import type { runDefaultReplay } from './runDefaultReplay';

/** Keep resolution at the original module address while supplying frozen source. */
const entry = '\0default-replay-entry';

/**
 * Compile a mounted engine with replay taps. The source variant replaces all U4
 * producers and the operation interpreter with the checked-in baseline text.
 * @param variant - Current source, or the baseline snapshot for U4-owned modules
 * @returns The isolated mounted replay entry
 */
export async function buildDefaultReplay(
  variant: 'current' | 'frozen',
): Promise<typeof runDefaultReplay> {
  const here = dirname(fileURLToPath(import.meta.url));
  const settle = resolve(here, '../../../../settle');
  const packageRoot = resolve(here, '../../../../../../..');
  const snapshots = new Map<string, string>();
  if (variant === 'frozen')
    for (const name of readdirSync(join(here, 'frozen'), {
      recursive: true,
      encoding: 'utf8',
    }))
      if (name.endsWith('.ts.source'))
        snapshots.set(
          resolve(settle, name.slice(0, -'.source'.length)),
          join(here, 'frozen', name),
        );
  const reached = new Set<string>();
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
        name: 'default-replay-source',
        resolveId(id, importer) {
          if (id === entry) return entry;
          if (variant !== 'frozen' || !importer || !id.startsWith('.')) return;
          const request = resolve(dirname(importer), id);
          return [request, request + '.ts', join(request, 'index.ts')].find(
            (candidate) => snapshots.has(candidate),
          );
        },
        load(id) {
          if (id === entry)
            return `import { runDefaultReplay } from ${JSON.stringify(join(here, 'runDefaultReplay.ts'))};
            register(runDefaultReplay);`;
          const snapshot = snapshots.get(id);
          if (snapshot) {
            reached.add(relative(settle, id).split(sep).join('/'));
            return readFileSync(snapshot, 'utf8');
          }
          return undefined;
        },
        transform(code, id) {
          if (id !== join(settle, 'operation/operation.ts')) return;
          return `import { observeReplay } from ${JSON.stringify(join(here, 'defaultReplayObserver.ts'))};
          ${observeOperationReplay(code, variant)}`;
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
    if (chunk?.type !== 'chunk') throw new Error('Missing replay engine chunk');
    if (variant === 'frozen')
      for (const mustFreeze of [
        'operation/operation.ts',
        'react/utils/defaults/selectDefault.ts',
        'react/utils/defaults/chooseReadyDefault.ts',
        'react/utils/defaults/buildDefaultWaits.ts',
        'solve/utils/view/collectSolvedView.ts',
        'solve/utils/view/collectDefaultPlaces.ts',
        'solve/utils/view/collectDefaultDependencies.ts',
        'solve/utils/view/captureDefaultProjection.ts',
      ])
        if (!reached.has(mustFreeze))
          throw new Error(`Unloaded frozen module: ${mustFreeze}`);
    let replay: typeof runDefaultReplay | undefined;
    const register = (run: typeof runDefaultReplay) => {
      replay = run;
    };
    new Function('require', 'register', chunk.code)(
      createRequire(import.meta.url),
      register,
    );
    if (!replay) throw new Error('Missing mounted replay entry');
    return replay;
  } finally {
    await bundle.close();
  }
}
