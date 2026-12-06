import type { ReplayScene } from './types';
import type { BorrowChoice, BorrowFeature } from './generateBorrowReplays/composition';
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
): ReplayScene & { readonly features: readonly BorrowFeature[] } {
  if (!Number.isSafeInteger(seed) || seed < 0 || !Number.isSafeInteger(size) || size < 2)
    throw new RangeError('Replay generation needs a nonnegative seed and a size of at least two');
  const next = nextBorrowRandom(seed);
  const pick: BorrowChoice = (bound) => (next() >>> 8) % bound;
  const width = 2 + pick(size - 1);
  const amount = 1 + pick(31);
  const holder = createBorrowShape('/holder', 1 + pick(3), pick);
  const rows = Array.from({ length: width }, (_, index) => ({ n: amount + index }));
  const value = { tick: 0, open: false, opening: { raw: amount }, rows, holder: holder.value };
  const mount = pick(3) === 0;
  const features: readonly BorrowFeature[] = [...new Set<BorrowFeature>([
    'raw terminal', 'closing terminal', 'load opening', ...holder.features,
  ])];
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
    value, context: { show: true }, ...(mount ? { mount: false as const } : {}),
    // If/then guards use the injected validator in reachedViewReplays.guardExit.
    ...(features.includes('validator') && { validator: {
      compile: () => () => null,
      compileGuard: () => (input: unknown) =>
        !!input && typeof input === 'object' && Reflect.get(input, 'valid') === true,
    } }),
    operations: generateBorrowOperations(holder, value, mount, pick),
    features,
  };
}
