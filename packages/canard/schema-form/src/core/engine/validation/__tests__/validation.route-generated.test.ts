import { expect, it } from 'vitest';

import { generateRouteCase } from './fixtures/routeOracle/generateRouteCase';
import { observeRouting } from './fixtures/routeOracle/observeRouting';
import { routeOracleValidators } from './fixtures/routeOracle/routeOracleValidators';

it.each(routeOracleValidators.filter(({ dialect }) => dialect === '2020-12'))(
  'does not require delivery of an oracle-only issue under $name',
  async (config) => {
    const { schema, value } = generateRouteCase(36087, config.dialect);
    const { truth, written, unboundPlacement } = await observeRouting(
      schema,
      value,
      config,
    );

    expect(truth).toContain('/d/0/oneOf/e1 pattern {"pattern":"^y"}');
    expect(
      written.some((issue) => issue.startsWith('["/d/0/oneOf/e1","pattern",')),
    ).toBe(false);
    expect(unboundPlacement).toEqual({ missing: [], extra: [] });
  },
);
