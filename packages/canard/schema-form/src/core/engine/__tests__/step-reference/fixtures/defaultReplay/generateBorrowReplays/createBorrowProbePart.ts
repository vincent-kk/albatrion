import type { BorrowChoice, BorrowPart } from './composition';
import { createBorrowTuple } from './createBorrowTuple';
import { createBorrowFlagReaders } from './createBorrowFlagReaders';
import { createBorrowWideSiblings } from './createBorrowWideSiblings';
import { createBorrowOpenBoxes } from './createBorrowOpenBoxes';
import { createBorrowCallbackPart } from './createBorrowCallbackPart';

const mechanisms = [
  createBorrowTuple, createBorrowFlagReaders, createBorrowOpenBoxes, createBorrowCallbackPart,
] as const;

/**
 * Compose a sampled interaction alongside the independent recursive feature tree.
 * @param path - Live host address
 * @param seed - Seed used to reserve four inexpensive wide workloads in the full range
 * @param pick - Replay-local bounded sampler for the interaction and its contents
 * @returns A focused interaction inside a generated form
 */
export function createBorrowProbePart(path: string, seed: number, pick: BorrowChoice): BorrowPart {
  return seed % 24 === 0 ? createBorrowWideSiblings(path, pick) : mechanisms[pick(mechanisms.length)](path, pick);
}
