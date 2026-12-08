import type { ReplayScene } from './types';
import type { BorrowChoice, BorrowFeature, BorrowPlacement } from './generateBorrowReplays/composition';
import { createBorrowObservation } from './generateBorrowReplays/createBorrowObservation';
import { createBorrowShape } from './generateBorrowReplays/createBorrowShape';
import { generateBorrowOperations } from './generateBorrowReplays/generateBorrowOperations';
import { nextBorrowRandom } from './generateBorrowReplays/nextBorrowRandom';
import { placeBorrowParts } from './generateBorrowReplays/placeBorrowParts';

/**
 * Compose a valid authored schema and state-aware sequence from one reproducible seed.
 * The root always includes an observation holder with three fields (tick, open
 * and box). A first load opens the box; the five shared actions are context,
 * interaction, tick write, load and validate. Placements have at most two
 * levels, and a nested record placement contributes one member.
 * @param seed - Nonnegative safe integer folded into the replay-local random stream
 * @param size - Upper bound on independently drawn root entries, at least two
 * @returns A replay scene with occurrence and placement inventories for the coverage census
 */
export function generateBorrowReplays(
  seed: number, size = 8,
): ReplayScene & { readonly features: readonly BorrowFeature[]; readonly occurrences: readonly BorrowFeature[]; readonly exercisedOccurrences: number; readonly placements: readonly BorrowPlacement[] } {
  if (!Number.isSafeInteger(seed) || seed < 0 || !Number.isSafeInteger(size) || size < 2)
    throw new RangeError('Replay generation needs a nonnegative seed and a size of at least two');
  const next = nextBorrowRandom(seed);
  const pick: BorrowChoice = bound => (next() >>> 8) % bound;
  const observation = 'observed' + pick(23);
  const width = Math.min(size, 3 + pick(3));
  const fields = Array.from({ length: width }, (_, index) => {
    const key = 'field' + index + '_' + pick(11);
    return [key, createBorrowShape('/' + key, 1 + Number(pick(4) === 0), pick)] as const;
  });
  const form = placeBorrowParts('', [[observation, createBorrowObservation(pick)], ...fields]);
  const value = form.value as Record<string, unknown>;
  const operationsStartUnmounted = pick(3) === 0;
  const context = {
    show: pick(2) === 0,
    measure: (input: unknown) => {
      if (typeof input === 'number') return input;
      if (!input || typeof input !== 'object') return 0;
      const scalar = Reflect.get(input, 'n') ?? Reflect.get(input, '0') ?? Reflect.get(input, 'nested')?.n;
      return typeof scalar === 'number' ? scalar : 0;
    },
  };
  const sequence = generateBorrowOperations(form, value, observation, context, operationsStartUnmounted, pick);
  return {
    schema: form.schema, value, context, nodeObservationPaths: form.observePaths,
    ...(operationsStartUnmounted && { mount: false }),
    // Independently placed if/then/else declarations share the reachedViewReplays.guardExit validator protocol.
    validator: {
      compile: (copy) => {
        if (typeof copy !== 'object' || copy.type !== 'object') throw new Error('Expected authored root record');
        return (input) => input === undefined || typeof input === 'object' ? null : [];
      },
      release: (copy) => {
        if (typeof copy !== 'object' || copy.type !== 'object') throw new Error('Expected validation copy at eviction');
      },
      compileGuard: () => (input: unknown) =>
        !!input && typeof input === 'object' && Reflect.get(input, 'valid') === true,
    },
    ...sequence,
    features: [...new Set(form.features)], occurrences: form.drawn ?? [], placements: form.placements ?? [],
  };
}
