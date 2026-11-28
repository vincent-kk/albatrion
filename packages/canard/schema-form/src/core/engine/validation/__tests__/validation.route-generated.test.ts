import { expect, it } from 'vitest';

import { generateRouteCase } from './fixtures/routeOracle/generateRouteCase';
import { observeGeneratedRouting } from './fixtures/routeOracle/observeGeneratedRouting';
import {
  ROUTE_INGREDIENTS,
  type RouteIngredient,
  readRouteIngredients,
} from './fixtures/routeOracle/readRouteIngredients';
import {
  type RouteOracleDialect,
  routeOracleValidators,
} from './fixtures/routeOracle/routeOracleValidators';

/** Last generated seed; the range runs in every tier so the pinned seeds stay comparable. */
const SEEDS = 600;

/** Least share of seeds that must contain each ingredient. */
const INGREDIENT_FLOOR = SEEDS / 20;

/** Ingredient spelled only by the other dialect's validators. */
const FOREIGN_INGREDIENT: Readonly<
  Record<RouteOracleDialect, RouteIngredient>
> = {
  'draft-07': 'untracked dependentSchemas',
  '2020-12': 'untracked dependencies',
};

/**
 * Today's result of the generated seeds under one configuration. The requirement is that no
 * seed hides a truth issue; the routing rule does not meet it yet, so `hidden` lists exactly the
 * seeds that hide one, and a rule change that moves a seed edits this entry and cannot pass
 * silently. The build empties `hidden`. A truth issue whose instance path names no node stays
 * in the form-level issue list but no node shows it; `unplaced` lists those seeds apart, since
 * no branch decision removes them.
 */
interface PinnedGeneratedRouting {
  /** Seeds with a truth issue the form does not show on the node its instance path names, ascending. */
  readonly hidden: readonly number[];
  /** Seeds with a truth issue whose instance path names no node, ascending. */
  readonly unplaced: readonly number[];
  /** Issues shown beyond the truth, summed over the seeds; it may only go down. */
  readonly extra: number;
  /** Seeds whose schema the form cannot load or the validator cannot compile. */
  readonly skipped: number;
}

/** Results per configuration name. */
const pinned: Readonly<Record<string, PinnedGeneratedRouting>> = {
  ajv6: {
    hidden: [
      8, 33, 80, 85, 113, 125, 161, 228, 258, 275, 320, 326, 341, 372, 406, 416,
      437, 468, 527, 590,
    ],
    unplaced: [
      4, 8, 48, 99, 109, 115, 136, 141, 149, 157, 184, 185, 195, 216, 219, 225,
      227, 228, 235, 246, 258, 284, 300, 334, 366, 373, 374, 400, 427, 439, 495,
      512, 526, 535, 554, 580, 583, 584, 589,
    ],
    extra: 382,
    skipped: 23,
  },
  'ajv6-separate': {
    hidden: [133, 590],
    unplaced: [
      4, 8, 48, 99, 109, 115, 136, 141, 149, 157, 184, 185, 195, 216, 219, 225,
      227, 228, 235, 246, 258, 284, 300, 334, 366, 373, 374, 400, 427, 439, 495,
      512, 526, 535, 554, 580, 583, 584, 589,
    ],
    extra: 657,
    skipped: 23,
  },
  ajv7: {
    hidden: [
      8, 33, 80, 85, 113, 125, 161, 228, 258, 275, 320, 326, 341, 372, 406, 416,
      437, 468, 527, 590,
    ],
    unplaced: [
      4, 8, 48, 99, 109, 115, 136, 141, 149, 157, 184, 185, 195, 216, 219, 225,
      227, 228, 235, 246, 258, 284, 300, 334, 366, 373, 374, 400, 427, 439, 495,
      512, 526, 535, 554, 580, 583, 584, 589,
    ],
    extra: 428,
    skipped: 23,
  },
  'ajv7-separate': {
    hidden: [133, 590],
    unplaced: [
      4, 8, 48, 99, 109, 115, 136, 141, 149, 157, 184, 185, 195, 216, 219, 225,
      227, 228, 235, 246, 258, 284, 300, 334, 366, 373, 374, 400, 427, 439, 495,
      512, 526, 535, 554, 580, 583, 584, 589,
    ],
    extra: 705,
    skipped: 23,
  },
  ajv8: {
    hidden: [8, 80, 85, 113, 125, 161, 228, 275, 326, 341, 406, 416, 468, 590],
    unplaced: [
      4, 8, 48, 99, 109, 115, 136, 141, 149, 157, 195, 219, 228, 235, 246, 300,
      374, 400, 427, 439, 512, 535, 554, 580, 584, 589,
    ],
    extra: 296,
    skipped: 139,
  },
  'ajv8-separate': {
    hidden: [133, 590],
    unplaced: [
      4, 8, 48, 99, 109, 115, 136, 141, 149, 157, 195, 219, 228, 235, 246, 300,
      374, 400, 427, 439, 512, 535, 554, 580, 584, 589,
    ],
    extra: 467,
    skipped: 139,
  },
  'ajv8-2020': {
    hidden: [8, 80, 85, 86, 113, 161, 228, 275, 326, 341, 406, 416, 468, 590],
    unplaced: [
      4, 8, 42, 43, 48, 90, 93, 99, 102, 108, 109, 113, 136, 141, 149, 157, 161,
      169, 182, 187, 195, 200, 219, 228, 231, 235, 246, 300, 374, 400, 417, 427,
      439, 512, 535, 554, 580, 584, 589,
    ],
    extra: 343,
    skipped: 142,
  },
  'ajv8-2020-separate': {
    hidden: [133, 590],
    unplaced: [
      4, 8, 42, 43, 48, 90, 93, 99, 102, 108, 109, 113, 136, 141, 149, 157, 161,
      169, 182, 187, 195, 200, 219, 228, 231, 235, 246, 300, 374, 400, 417, 427,
      439, 512, 535, 554, 580, 584, 589,
    ],
    extra: 522,
    skipped: 142,
  },
};

it.each(['draft-07', '2020-12'] as const)(
  'generates every ingredient in at least one seed of twenty under %s',
  (dialect) => {
    const counts = new Map<RouteIngredient, number>();
    for (let seed = 1; seed <= SEEDS; seed++)
      for (const ingredient of readRouteIngredients(
        generateRouteCase(seed, dialect).schema,
      ))
        counts.set(ingredient, (counts.get(ingredient) ?? 0) + 1);
    const rare = ROUTE_INGREDIENTS.filter(
      (ingredient) =>
        ingredient !== FOREIGN_INGREDIENT[dialect] &&
        (counts.get(ingredient) ?? 0) < INGREDIENT_FLOOR,
    );
    expect(rare).toEqual([]);
  },
);

it.each(routeOracleValidators)(
  'gives the generated seeds their pinned routing under $name',
  async (config) => {
    const { hidden, unplaced, extra, skipped, untruthful, values } =
      await observeGeneratedRouting(config, SEEDS);
    expect(untruthful).toEqual([]);
    expect(skipped * 3).toBeLessThan(SEEDS);
    expect(
      Object.entries(values)
        .filter(([, count]) => count === 0)
        .map(([name]) => name),
    ).toEqual([]);
    expect({ hidden, unplaced, extra, skipped }).toStrictEqual(
      pinned[config.name],
    );
  },
  60_000,
);
