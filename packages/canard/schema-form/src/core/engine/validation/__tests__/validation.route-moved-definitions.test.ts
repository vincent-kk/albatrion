import { expect, it } from 'vitest';

import { observeGeneratedRouting } from './fixtures/routeOracle/observeGeneratedRouting';
import { routeOracleValidators } from './fixtures/routeOracle/routeOracleValidators';

/** Last generated seed, the range the generated routing test pins. */
const SEEDS = 600;

/** Locations outside the schema keywords where authored definitions may live. */
const containers: readonly [string, ...string[]][] = [
  ['x-defs'],
  ['components', 'schemas'],
];

it.each(routeOracleValidators)(
  'shows every truth issue that has a field when definitions move outside schema keywords under $name',
  async (config) => {
    const failures: Record<string, readonly number[]> = {};
    for (const path of containers) {
      const { hidden, untruthful, skipped } = await observeGeneratedRouting(
        config,
        SEEDS,
        path,
      );
      expect(untruthful).toEqual([]);
      expect(skipped * 3).toBeLessThan(SEEDS);
      failures[path.join('/')] = hidden;
    }
    expect(failures).toEqual({ 'x-defs': [], 'components/schemas': [] });
  },
  60_000,
);
