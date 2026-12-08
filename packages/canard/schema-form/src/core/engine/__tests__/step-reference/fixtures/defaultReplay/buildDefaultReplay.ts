import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rolldown } from 'rolldown';

import { modelValueProducers } from './modelValueProducers';
import { readModelValueProducerAnchors } from './readModelValueProducerAnchors';
import { transformReplayBoundaryIdentities } from './transformReplayBoundaryIdentities';
import { transformModelValueProducers } from './transformModelValueProducers';
import { observeOperationReplay } from './observeOperationReplay';
import type { runDefaultReplay } from './runDefaultReplay';
import type { ReplayProbe } from './types/ReplayProbe';

/** The first product-free U4 base owns every frozen engine module. */
const baseCommit = 'ab8f148e0';

/** Resolves to the shared test runner without making it part of the frozen product. */
const entry = '\0default-replay-entry';

/** Selects the working product sources or the sealed product tree. */
type Variant = 'current' | 'frozen';

/**
 * Turn a source import into a package path before querying the Git tree.
 * @param id - Resolver request with any declared package alias still intact
 * @param importer - Absolute path to the requesting source
 * @param src - Absolute package source directory
 * @returns The requested path, or undefined for a runtime dependency
 */
function sourceRequest(id: string, importer: string, src: string) {
  if (id === '@/schema-form') return src;
  if (id.startsWith('@/schema-form/'))
    return join(src, id.slice('@/schema-form/'.length));
  if (id.startsWith('.')) return resolve(dirname(importer), id);
  return isAbsolute(id) ? id : undefined;
}

/**
 * Compile a mounted replay. The frozen graph resolves package sources from a
 * single Git tree. The test entry and its observations are shared by both arms.
 * @param variant - Working product or complete baseline source graph
 * @param probe - Optional test instrumentation that traces the same mounted engine
 * @param strict - Runs the bundle with a `'use strict'` prologue, as the ESM product runs; only the freeze check's
 * bundle sets it, so a write into a frozen container throws where the product would
 * @param freshModule - Evaluate a fresh copy of the compiled graph for each replay
 * @returns An isolated mounted replay entry; with a probe, its handed-out observation pass runs in a second bundle
 * without the probe, so the probe sees only the compared run
 */
export async function buildDefaultReplay(
  variant: Variant,
  probe?: ReplayProbe,
  strict?: true,
  freshModule?: true,
): Promise<typeof runDefaultReplay> {
  const here = dirname(fileURLToPath(import.meta.url));
  const packageRoot = resolve(here, '../../../../../../..');
  const src = join(packageRoot, 'src');
  const worktree = resolve(packageRoot, '../../..');
  const harness = here + sep;
  const operation = join(src, 'core/engine/settle/operation/operation.ts');
  const borrowedReading = join(src, 'core/engine/settle/solve/utils/view/utils/readBorrowedPublishedField.ts');
  const evaluateDerived = join(src, 'core/engine/settle/solve/utils/derived/evaluateDerived.ts');
  const heldReplay = join(src, 'core/engine/settle/solve/utils/graph/settleLayout/registers/replayHeldComponent.ts');
  const nodeFactory = join(src, 'core/surface/utils/fieldNodeFactory.ts');
  const expressionCompiler = join(src, 'core/engine/blueprint/compileBlueprintExpressions/compileBlueprintExpressions.ts');
  const frozen = variant === 'frozen';
  const paths = new Set<string>();
  const missing = new Set<string>();
  const transformedProducers = new Set<string>();
  let tapped = false;
  if (frozen) {
    const tracked = execFileSync(
      'git',
      [
        '-C', worktree, 'ls-tree', '-r', '-z', '--name-only', baseCommit,
        '--', relative(worktree, src),
      ],
      { encoding: 'utf8' },
    );
    for (const file of tracked.split('\0'))
      if (file) paths.add(resolve(worktree, file));
  }
  const bundle = await rolldown({
    input: entry,
    platform: 'node',
    tsconfig: join(packageRoot, 'tsconfig.json'),
    external: (id) =>
      id !== entry && !id.startsWith('@/') && !id.startsWith('.') && !isAbsolute(id),
    plugins: [
      {
        name: 'default-replay-source',
        resolveId(id, importer) {
          if (id === entry) return entry;
          if (!frozen || !importer) return undefined;
          const request = sourceRequest(id, importer, src);
          if (
            !request ||
            (request !== src && !request.startsWith(src + sep)) ||
            request.startsWith(harness)
          )
            return undefined;
          return [
            request,
            request + '.ts',
            request + '.tsx',
            join(request, 'index.ts'),
            join(request, 'index.tsx'),
          ].find((candidate) => paths.has(candidate)) ?? request;
        },
        load(id) {
          if (id === entry)
            return `import { runDefaultReplay } from ${JSON.stringify(join(here, 'runDefaultReplay.ts'))};
              register(runDefaultReplay);`;
          if (!frozen || id.startsWith(harness) || !id.startsWith(src + sep))
            return undefined;
          const path = relative(worktree, id).split(sep).join('/');
          if (paths.has(id))
            return execFileSync(
              'git',
              ['-C', worktree, 'show', `${baseCommit}:${path}`],
              { encoding: 'utf8', maxBuffer: 8_000_000 },
            );
          missing.add(path);
          return 'export {};';
        },
        transform(code, id) {
          const path = relative(src, id);
          if (probe) code = probe.transform(code, path);
          const untapped = code;
          code = transformReplayBoundaryIdentities(code, path, join(here, 'recordReplayBoundaryIdentity.ts'));
          if (!frozen)
            code = transformModelValueProducers(code, path, join(here, 'recordReplayModelValue.ts'),
              id => transformedProducers.add(id));
          if (!frozen && id === heldReplay) {
            const anchor = 'const { key } = register.member.rule;';
            if (code.split(anchor).length !== 2)
              throw new Error('Missing held replay observation anchor');
            return `import { observeHeldFormula } from ${JSON.stringify(join(here, 'observeHeldFormula.ts'))};
              ${code.replace(anchor, anchor + "\nif (register.kind === 'derived') observeHeldFormula(register.member.rule.pointer, register.cell.value.key.inputs, held.charges[ordinal][2]);")}`;
          }
          if (id === expressionCompiler) {
            const anchor = '          if (!evaluate) continue;';
            if (code.split(anchor).length !== 2)
              throw new Error('Missing expression observation anchor');
            return `import { observeExpressionEvaluate } from ${JSON.stringify(join(here, 'defaultReplayObserver.ts'))};
              ${code.replace(anchor, `${anchor}\n          evaluate = observeExpressionEvaluate(evaluate);`)}`;
          }
          if (id === nodeFactory) {
            const opening = '  return new RuntimeFieldNode(';
            const closing = '    {},\n  );\n};';
            if (code.split(opening).length !== 2 || code.split(closing).length !== 2)
              throw new Error('Missing node creation observation anchor');
            return `import { observeNodeCreated } from ${JSON.stringify(join(here, 'defaultReplayObserver.ts'))};
              ${code.replace(opening, '  return observeNodeCreated(new RuntimeFieldNode(').replace(closing, '    {},\n  ));\n};')}`;
          }
          if (id === evaluateDerived) {
            const anchor = 'const inputs = rule.arguments.map(read);';
            if (code.split(anchor).length !== 2)
              throw new Error('Missing formula evaluation observation anchor');
            return `import { observeFormulaCall } from ${JSON.stringify(join(here, 'observeFormulaCall.ts'))};
              ${code.replace(anchor, anchor + '\nobserveFormulaCall(rule.pointer);')}`;
          }
          if (!frozen && id === borrowedReading) {
            const anchor = 'const pointer = prior.context.dataPath;';
            if (code.split(anchor).length !== 2)
              throw new Error('Missing late replay borrowed-reading anchor');
            return `import { observeBorrowedReplay } from ${JSON.stringify(join(here, 'observeBorrowedReplay.ts'))};
              ${code.replace(anchor, anchor + '\nobserveBorrowedReplay(pointer);')}`;
          }
          if (id !== operation) return probe || code !== untapped ? code : undefined;
          tapped = true;
          return `import { observeReplay, observeReplayOutcome, observeSolvedReplay, observeLateSolve } from ${JSON.stringify(join(here, 'defaultReplayObserver.ts'))};
            ${observeOperationReplay(code, variant)}`;
        },
      },
    ],
  });
  let output: Awaited<ReturnType<typeof bundle.generate>> | undefined;
  try {
    output = await bundle.generate({ format: 'cjs', codeSplitting: false });
  } catch (error) {
    if (!missing.size) throw error;
  } finally {
    await bundle.close();
  }
  if (missing.size)
    throw new Error(
      `Unfrozen modules at ${baseCommit}:\n${[...missing].sort().join('\n')}`,
    );
  if (!frozen) {
    const expected = [...new Set(modelValueProducers.map(({ file }) => file))].flatMap(readModelValueProducerAnchors);
    const untouched = expected.filter(({ id }) => !transformedProducers.has(id));
    if (untouched.length) throw new Error('Untransformed model-value anchors: ' + untouched.map(({ id }) => id).join(', '));
  }
  if (!tapped)
    throw new Error(`Missing settlement observation entry in the ${variant} graph`);
  const chunk = output?.output[0];
  if (chunk?.type !== 'chunk') throw new Error('Missing replay engine chunk');
  const evaluate = new Function('require', 'register', 'replayProbe', (strict ? "'use strict';\n" : '') + chunk.code);
  const require = createRequire(import.meta.url);
  const instantiate = () => {
    let replay: typeof runDefaultReplay | undefined;
    evaluate(require, (run: typeof runDefaultReplay) => { replay = run; }, probe?.capture);
    if (!replay) throw new Error('Missing mounted replay entry');
    return replay;
  };
  const replay: typeof runDefaultReplay = freshModule
    ? (...args) => instantiate()(...args)
    : instantiate();
  if (!probe || probe.changesEngine) return replay;
  const probed = replay;
  const plain = await buildDefaultReplay(variant, undefined, strict, freshModule);
  return (scene, _observe, judges) => probed(scene, (again) => plain(again).handedOut, judges);
}
