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

/** Issues shown beyond the truth under each validator and definition container. */
const pinnedExtra: Readonly<Record<string, Readonly<Record<string, number>>>> =
  {
    ajv6: { 'x-defs': 288, 'components/schemas': 288 },
    'ajv6-separate': { 'x-defs': 419, 'components/schemas': 419 },
    ajv7: { 'x-defs': 316, 'components/schemas': 316 },
    'ajv7-separate': { 'x-defs': 464, 'components/schemas': 464 },
    ajv8: { 'x-defs': 206, 'components/schemas': 206 },
    'ajv8-separate': { 'x-defs': 306, 'components/schemas': 306 },
    'ajv8-2020': { 'x-defs': 266, 'components/schemas': 266 },
    'ajv8-2020-separate': { 'x-defs': 369, 'components/schemas': 369 },
  };

it.each(routeOracleValidators)(
  'preserves truth issues and pins extra issues when definitions move outside schema keywords under $name',
  async (config) => {
    const failures: Record<string, readonly number[]> = {};
    const extraByContainer: Record<string, number> = {};
    for (const path of containers) {
      const { hidden, untruthful, skipped, extra } =
        await observeGeneratedRouting(config, SEEDS, path);
      expect(untruthful).toEqual([]);
      expect(skipped * 3).toBeLessThan(SEEDS);
      const name = path.join('/');
      failures[name] = hidden;
      extraByContainer[name] = extra;
    }
    expect(failures).toEqual({ 'x-defs': [], 'components/schemas': [] });
    expect(extraByContainer).toEqual(pinnedExtra[config.name]);
  },
  60_000,
);
