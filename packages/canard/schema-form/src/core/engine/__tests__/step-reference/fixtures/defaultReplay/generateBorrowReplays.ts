import type { ReplayScene } from './types';
import type { BorrowChoice, BorrowFeature, BorrowPlacement } from './generateBorrowReplays/composition';
import { createBorrowProbePart } from './generateBorrowReplays/createBorrowProbePart';
import { createBorrowPlacements } from './generateBorrowReplays/createBorrowPlacements';
import { placeBorrowParts } from './generateBorrowReplays/placeBorrowParts';
import { createBorrowShape } from './generateBorrowReplays/createBorrowShape';
import { generateBorrowOperations } from './generateBorrowReplays/generateBorrowOperations';
import { nextBorrowRandom } from './generateBorrowReplays/nextBorrowRandom';

/**
 * Compose a valid authored schema and state-aware sequence from one reproducible seed.
 * @param seed - Nonnegative safe integer folded into the replay-local random stream
 * @param size - Maximum initial width of the editable sibling array, at least two
 * @returns A replay scene with its feature inventory for the coverage census
 */
export function generateBorrowReplays(
  seed: number, size = 8,
): ReplayScene & { readonly features: readonly BorrowFeature[]; readonly occurrences: readonly BorrowFeature[]; readonly placements: readonly BorrowPlacement[] } {
  if (!Number.isSafeInteger(seed) || seed < 0 || !Number.isSafeInteger(size) || size < 2)
    throw new RangeError('Replay generation needs a nonnegative seed and a size of at least two');
  const next = nextBorrowRandom(seed);
  const pick: BorrowChoice = (bound) => (next() >>> 8) % bound;
  const width = 2 + pick(size - 1);
  const amount = 1 + pick(31);
  const tree = createBorrowShape('/holder/tree', 1 + pick(2), pick);
  const placements = createBorrowPlacements('/holder', pick);
  const probe = createBorrowProbePart('/holder/probe', seed, pick);
  const holder = placeBorrowParts('/holder', [['tree', tree], ...placements, ['probe', probe]]);
  // Each retained capture includes the entire wide subtree, so bound unrelated writes on those forms.
  const focusedActions = probe.features.includes('wide siblings')
    ? [...probe.actions, ...tree.actions.slice(0, 1)]
    : undefined;
  const rows = Array.from({ length: width }, (_, index) => ({ n: amount + index }));
  const value = { tick: 0, open: false, opening: { raw: amount }, rows, holder: holder.value };
  const mount = pick(3) === 0;
  const occurrences: readonly BorrowFeature[] = [
    'raw terminal', 'closing terminal', 'load opening', ...holder.features,
  ];
  const features = [...new Set(occurrences)];
  const context = { show: true, ...(features.includes('authored object callbacks') && {
    measure: (input: unknown) => input && typeof input === 'object' ? Number(Reflect.get(input, 'n') ?? 0) : 0,
  }) };
  return {
    schema: {
      type: 'object',
      properties: {
        tick: { type: 'number' },
        open: { type: 'boolean' },
        opening: {
          type: 'object',
          properties: { ready: { type: 'number', default: amount }, raw: { type: 'number' } },
        },
        rows: { type: 'array', items: { type: 'object', properties: { n: { type: 'number' } } } },
        holder: holder.schema,
      },
      // MODEL options.terminal and openingCoverageReplayScenes permit the terminal-to-branch load.
      allOf: [{
        controls: { active: './open === false' },
        properties: { opening: { options: { terminal: true } } },
      }],
    },
    value, context, nodeObservationPaths: holder.observePaths, ...(mount ? { mount: false as const } : {}),
    // If/then guards use the injected validator in reachedViewReplays.guardExit.
    ...(features.includes('validator') && { validator: {
      compile: (copy) => {
        if (typeof copy !== 'object' || copy.type !== 'object') throw new Error('Expected authored root record');
        return (input) => input === undefined || typeof input === 'object' ? null : [];
      },
      // validation.lifetime.test.ts hands the validation copy to release on eviction.
      release: (copy) => {
        if (typeof copy !== 'object' || copy.type !== 'object') throw new Error('Expected validation copy at eviction');
      },
      compileGuard: () => (input: unknown) =>
        !!input && typeof input === 'object' && Reflect.get(input, 'valid') === true,
    } }),
    operations: generateBorrowOperations(holder, value, context, mount, pick, focusedActions),
    features, occurrences, placements: holder.placements ?? [],
  };
}
