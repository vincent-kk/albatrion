import { expect, it } from 'vitest';

import {
  type WrittenIssueDifference,
  compareWrittenIssues,
} from './fixtures/routeOracle/compareWrittenIssues';
import { generateRouteCase } from './fixtures/routeOracle/generateRouteCase';
import {
  type GeneratedRouting,
  observeGeneratedRouting,
} from './fixtures/routeOracle/observeGeneratedRouting';
import { observeRouting } from './fixtures/routeOracle/observeRouting';
import {
  ROUTE_INGREDIENTS,
  type RouteIngredient,
} from './fixtures/routeOracle/readRouteIngredients';
import {
  type RouteOracleDialect,
  type RouteOracleValidator,
  routeOracleValidators,
} from './fixtures/routeOracle/routeOracleValidators';

/** Last generated seed; the range runs in every tier so the pinned seeds stay comparable. */
const SEEDS = 600;

/** Least number of validated seeds that must contain each ingredient. */
const INGREDIENT_FLOOR = SEEDS / 20;

/** Ingredient spelled only by the other dialect's validators. */
const FOREIGN_INGREDIENT: Readonly<
  Record<RouteOracleDialect, RouteIngredient>
> = {
  'draft-07': 'untracked dependentSchemas',
  '2020-12': 'untracked dependencies',
};

/**
 * The recorded result of the generated seeds under one configuration, beside the requirement
 * that no seed hides a truth issue. `unplaced` lists seeds with truth issues whose instance
 * paths name no node, so those issues are checked separately against the nearest node's nested
 * list. A routing change that moves a count edits this entry and cannot pass silently.
 */
interface PinnedGeneratedRouting {
  /** Seeds with a truth issue whose instance path names no node of its own, ascending. */
  readonly unplaced: readonly number[];
  /**
   * Issues shown beyond the truth, summed over the seeds: what the rule keeps visible without
   * certainty. Any change, up or down, is a change in what the rule decides and edits this pin.
   */
  readonly extra: number;
  /** Seeds whose schema the form cannot load or the validator cannot compile. */
  readonly skipped: number;
  /**
   * Ingredients that fewer validated seeds than the floor contain, with their exact counts: a
   * gap where the form or the validator refuses every seed with the ingredient, so the routing
   * of that ingredient goes unchecked under this configuration.
   */
  readonly rare: Readonly<Partial<Record<RouteIngredient, number>>>;
}

/** Results per configuration name. */
const pinned: Readonly<Record<string, PinnedGeneratedRouting>> = {
  ajv6: {
    unplaced: [
      4, 8, 48, 109, 115, 136, 141, 149, 157, 184, 185, 195, 216, 219, 225, 227,
      228, 235, 246, 258, 284, 300, 334, 366, 373, 374, 400, 427, 439, 495, 512,
      526, 535, 554, 568, 580, 583, 584, 589,
    ],
    extra: 288,
    skipped: 26,
    rare: {},
  },
  'ajv6-separate': {
    unplaced: [
      4, 8, 48, 109, 115, 136, 141, 149, 157, 184, 185, 195, 216, 219, 225, 227,
      228, 235, 246, 258, 284, 300, 334, 366, 373, 374, 400, 427, 439, 495, 512,
      526, 535, 554, 568, 580, 583, 584, 589,
    ],
    extra: 419,
    skipped: 26,
    rare: {},
  },
  ajv7: {
    unplaced: [
      4, 8, 48, 109, 115, 136, 141, 149, 157, 184, 185, 195, 216, 219, 225, 227,
      228, 235, 246, 258, 284, 300, 334, 366, 373, 374, 400, 427, 439, 495, 512,
      526, 535, 554, 568, 580, 583, 584, 589,
    ],
    extra: 316,
    skipped: 26,
    rare: {},
  },
  'ajv7-separate': {
    unplaced: [
      4, 8, 48, 109, 115, 136, 141, 149, 157, 184, 185, 195, 216, 219, 225, 227,
      228, 235, 246, 258, 284, 300, 334, 366, 373, 374, 400, 427, 439, 495, 512,
      526, 535, 554, 568, 580, 583, 584, 589,
    ],
    extra: 464,
    skipped: 26,
    rare: {},
  },
  ajv8: {
    unplaced: [
      4, 8, 48, 109, 115, 136, 141, 149, 157, 195, 219, 228, 235, 246, 300, 374,
      400, 427, 439, 512, 535, 554, 568, 580, 584, 589,
    ],
    extra: 206,
    skipped: 137,
    rare: { 'reference to the root': 0 },
  },
  'ajv8-separate': {
    unplaced: [
      4, 8, 48, 109, 115, 136, 141, 149, 157, 195, 219, 228, 235, 246, 300, 374,
      400, 427, 439, 512, 535, 554, 568, 580, 584, 589,
    ],
    extra: 306,
    skipped: 137,
    rare: { 'reference to the root': 0 },
  },
  'ajv8-2020': {
    unplaced: [
      4, 8, 42, 43, 48, 90, 93, 102, 108, 109, 113, 136, 141, 149, 157, 161,
      169, 182, 187, 195, 200, 219, 228, 231, 235, 246, 300, 374, 400, 427, 439,
      512, 535, 554, 568, 580, 584, 589,
    ],
    extra: 266,
    skipped: 140,
    rare: { 'reference to the root': 0 },
  },
  'ajv8-2020-separate': {
    unplaced: [
      4, 8, 42, 43, 48, 90, 93, 102, 108, 109, 113, 136, 141, 149, 157, 161,
      169, 182, 187, 195, 200, 219, 228, 231, 235, 246, 300, 374, 400, 427, 439,
      512, 535, 554, 568, 580, 584, 589,
    ],
    extra: 369,
    skipped: 140,
    rare: { 'reference to the root': 0 },
  },
};

/** Generated routing per configuration name, observed once and shared by the tests of this file. */
const observations = new Map<string, Promise<GeneratedRouting>>();

/**
 * Observe the generated seeds under one configuration, once per configuration.
 * @param config - Validator configuration.
 * @returns The configuration's generated routing.
 */
const observe = (config: RouteOracleValidator) => {
  let observation = observations.get(config.name);
  if (!observation) {
    observation = observeGeneratedRouting(config, SEEDS);
    observations.set(config.name, observation);
  }
  return observation;
};

/**
 * Seeds whose validator issues differ between two draft-07 configurations, by cause. The three
 * plugins must write the same issue for the same validator error, so the rewrite count is 0.
 * The validators themselves report differently: AJV 6 ignores keywords beside a `$ref`, so it
 * reports such an error once where AJV 7 and 8 report it twice, and it names the property
 * under `propertyNames` (`propertyName`), which its plugin keeps as the rejected key.
 */
const pinnedWritten: Readonly<Record<string, WrittenIssueDifference>> = {
  'ajv6 ajv7': { rewrite: 0, validators: 146 },
  'ajv6 ajv8': { rewrite: 0, validators: 113 },
  'ajv7 ajv8': { rewrite: 0, validators: 0 },
  'ajv6-separate ajv7-separate': { rewrite: 0, validators: 207 },
  'ajv6-separate ajv8-separate': { rewrite: 0, validators: 161 },
  'ajv7-separate ajv8-separate': { rewrite: 0, validators: 0 },
};

it.each(routeOracleValidators)(
  'hides no truth issue of a generated seed, meets no location with a reference step inside it and gives the recorded counts and ingredient gaps under $name',
  async (config) => {
    const {
      hidden,
      unplaced,
      extra,
      skipped,
      untruthful,
      referenceSteps,
      values,
      ingredients,
    } = await observe(config);
    const rare: Partial<Record<RouteIngredient, number>> = {};
    for (const ingredient of ROUTE_INGREDIENTS) {
      const count = ingredients.get(ingredient) ?? 0;
      if (
        ingredient !== FOREIGN_INGREDIENT[config.dialect] &&
        count < INGREDIENT_FLOOR
      )
        rare[ingredient] = count;
    }
    expect(untruthful).toEqual([]);
    expect(skipped * 3).toBeLessThan(SEEDS);
    expect(
      Object.entries(values)
        .filter(([, count]) => count === 0)
        .map(([name]) => name),
    ).toEqual([]);
    expect(hidden).toEqual([]);
    expect(referenceSteps).toBe(0);
    expect({ unplaced, extra, skipped, rare }).toStrictEqual(
      pinned[config.name],
    );
  },
  60_000,
);

it('writes the same issues for a seed under the AJV 6, 7 and 8 plugins of draft-07, except where the validators differ', async () => {
  const byName = new Map(
    routeOracleValidators.map((config) => [config.name, config]),
  );
  const differences: Record<string, WrittenIssueDifference> = {};
  for (const pair of Object.keys(pinnedWritten)) {
    const [left, right] = pair.split(' ').map((name) => byName.get(name));
    if (!left || !right) throw new Error(`Unknown configuration in ${pair}`);
    differences[pair] = compareWrittenIssues(
      await observe(left),
      await observe(right),
    );
  }
  expect(differences).toStrictEqual(pinnedWritten);
}, 120_000);

/** Separately compiled references can share a target-relative location without proving every reading off. */
const pinnedExtraNested: Readonly<Record<string, number>> = {
  ajv6: 0,
  'ajv6-separate': 4,
  ajv7: 0,
  'ajv7-separate': 5,
  ajv8: 0,
  'ajv8-separate': 3,
  'ajv8-2020': 0,
  'ajv8-2020-separate': 5,
};

it('delivers every real issue at an undefined position to the nearest node and pins extra nested issues by validator configuration', async () => {
  const extraByConfig: Record<string, number> = {};
  for (const config of routeOracleValidators) {
    const { nestedDifferences } = await observe(config);
    expect(
      [...nestedDifferences].filter(([, { missing }]) => missing.length),
      config.name,
    ).toEqual([]);
    let extra = 0;
    for (const placement of nestedDifferences.values())
      extra += placement.extra.length;
    extraByConfig[config.name] = extra;
  }
  expect(extraByConfig).toStrictEqual(pinnedExtraNested);
}, 120_000);

it.each(routeOracleValidators.filter(({ dialect }) => dialect === '2020-12'))(
  'does not require delivery of an oracle-only issue under $name',
  async (config) => {
    const { schema, value } = generateRouteCase(36087, config.dialect);
    const { truth, written, nestedPlacement } = await observeRouting(
      schema,
      value,
      config,
    );

    expect(truth).toContain('/d/0/oneOf/e1 pattern {"pattern":"^y"}');
    expect(
      written.some((issue) => issue.startsWith('["/d/0/oneOf/e1","pattern",')),
    ).toBe(false);
    expect(nestedPlacement).toEqual({ missing: [], extra: [] });
  },
);
