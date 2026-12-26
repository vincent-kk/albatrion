import type { UnboundIssuePlacement } from './compareUnboundIssuePlacement';
import { generateRouteCase } from './generateRouteCase';
import { moveDefinitionsContainer } from './moveDefinitionsContainer';
import { NO_TRUTH, observeRouting } from './observeRouting';
import {
  type RouteIngredient,
  readRouteIngredients,
} from './readRouteIngredients';
import type { RouteOracleValidator } from './routeOracleValidators';

/** Where the leaves the value of one seed fails sit, relative to the branch each host's `kind` names. */
export type GeneratedValueClass =
  | 'selected only'
  | 'unselected only'
  | 'both'
  | 'neither';

/** The routing of generated seeds under one validator configuration. */
export interface GeneratedRouting {
  /** Seeds with a truth issue the form does not show although its instance path names a node, ascending. */
  readonly hidden: readonly number[];
  /** Seeds with a truth issue whose instance path names no node, which no node shows, ascending. */
  readonly unplaced: readonly number[];
  /** Truth issues without fields, summed over moved-definition seeds. */
  readonly noField: number;
  /** Issues the form shows that are not truth issues, summed over the seeds. */
  readonly extra: number;
  /** Seeds whose schema the form cannot load or the validator cannot compile. */
  readonly skipped: number;
  /** Seeds the form validated but the oracle could not build or compile a truth for, ascending. */
  readonly untruthful: readonly number[];
  /** Validator issues, summed over the validated seeds, whose `schemaPath` has a `$ref` segment before its last segment. */
  readonly referenceSteps: number;
  /** Validated seeds per value class. */
  readonly values: Readonly<Record<GeneratedValueClass, number>>;
  /** Validated seeds per ingredient their schema contains; an ingredient no validated seed contains is absent. */
  readonly ingredients: ReadonlyMap<RouteIngredient, number>;
  /** The validator issues of each validated seed, as `RoutingObservation.written`. */
  readonly written: ReadonlyMap<number, readonly string[]>;
  /** Seeds with a missing or extra delivery in a node's unbound error list. */
  readonly unboundDifferences: ReadonlyMap<number, UnboundIssuePlacement>;
}

/**
 * Remove each key of `keys` once from a copy of `from`.
 * @param from - Sorted issue keys.
 * @param keys - Issue keys to take away.
 * @returns The keys of `from` left over, counting repeats.
 */
const subtract = (from: readonly string[], keys: readonly string[]) => {
  const remaining = from.slice();
  for (const key of keys) {
    const index = remaining.indexOf(key);
    if (index >= 0) remaining.splice(index, 1);
  }
  return remaining;
};

/**
 * Generate seeds 1 to `seeds`, load each in a form validated by `config`, and compare the
 * issues the form shows with the truth.
 * @param config - Validator configuration used by the form and the truth.
 * @param seeds - Last seed of the range.
 * @param definitionPath - Moves each resource's definitions to this path before the form loads it.
 * @returns The seeds that hide a truth issue, the issues shown beyond the truth, and the counts, ingredients of validated seeds among them.
 * @throws When observing a seed fails other than by loading, compiling or building its truth.
 */
export const observeGeneratedRouting = async (
  config: RouteOracleValidator,
  seeds: number,
  definitionPath?: readonly [string, ...string[]],
): Promise<GeneratedRouting> => {
  const hidden: number[] = [];
  const unplacedSeeds: number[] = [];
  const untruthful: number[] = [];
  const values: Record<GeneratedValueClass, number> = {
    'selected only': 0,
    'unselected only': 0,
    both: 0,
    neither: 0,
  };
  const ingredients = new Map<RouteIngredient, number>();
  const written = new Map<number, readonly string[]>();
  const unboundDifferences = new Map<number, UnboundIssuePlacement>();
  let extra = 0;
  let noField = 0;
  let referenceSteps = 0;
  let skipped = 0;
  for (let seed = 1; seed <= seeds; seed++) {
    const { schema, value, failsSelected, failsUnselected } = generateRouteCase(
      seed,
      config.dialect,
    );
    let observation;
    try {
      observation = await observeRouting(
        definitionPath
          ? moveDefinitionsContainer(schema, definitionPath)
          : schema,
        value,
        config,
        undefined,
        undefined,
        definitionPath,
      );
    } catch (error) {
      if (error instanceof Error && error.message.startsWith(NO_TRUTH))
        untruthful.push(seed);
      else skipped++;
      continue;
    }
    const { truth, shown, unplaced, placement, unboundPlacement } = observation;
    if (unboundPlacement.missing.length || unboundPlacement.extra.length)
      unboundDifferences.set(seed, unboundPlacement);
    written.set(seed, observation.written);
    for (const ingredient of readRouteIngredients(schema))
      ingredients.set(ingredient, (ingredients.get(ingredient) ?? 0) + 1);
    if (placement) {
      if (placement.missing.length) hidden.push(seed);
      if (placement.noField) unplacedSeeds.push(seed);
      extra += placement.extra;
      noField += placement.noField;
    } else {
      const missing = subtract(truth, shown);
      if (subtract(missing, unplaced).length) hidden.push(seed);
      if (missing.some((key) => unplaced.includes(key)))
        unplacedSeeds.push(seed);
      extra += subtract(shown, truth).length;
    }
    referenceSteps += observation.referenceSteps;
    values[
      failsSelected
        ? failsUnselected
          ? 'both'
          : 'selected only'
        : failsUnselected
          ? 'unselected only'
          : 'neither'
    ]++;
  }
  return {
    hidden,
    unplaced: unplacedSeeds,
    noField,
    extra,
    skipped,
    untruthful,
    referenceSteps,
    values,
    ingredients,
    written,
    unboundDifferences,
  };
};
