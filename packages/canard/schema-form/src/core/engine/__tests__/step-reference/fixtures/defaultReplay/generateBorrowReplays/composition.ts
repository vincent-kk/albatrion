import type { ReplayOperation, ReplayScene } from '../types';
import type { borrowShapeNames } from './borrowShapeNames';

/** One independently supported mechanism in the generated form. */
export type BorrowFeature = (typeof borrowShapeNames)[number];

/** Placement of feature declarations below an item or alternative template. */
export interface BorrowPlacement {
  readonly location: 'item' | 'alternative' | 'conditional';
  readonly features: readonly BorrowFeature[];
}

/** A schema subtree and the live, root-relative operation choices it contributes. */
export interface BorrowPart {
  readonly schema: ReplayScene['schema'];
  readonly value: unknown;
  readonly features: readonly BorrowFeature[];
  readonly drawn?: readonly BorrowFeature[];
  readonly resetState?: () => void;
  readonly placements?: readonly BorrowPlacement[];
  readonly observePaths?: readonly string[];
  readonly actions: readonly (() => readonly ReplayOperation[])[];
}

/** A bounded random sampler drawing from a single replay-local seed state. */
export type BorrowChoice = (bound: number) => number;
