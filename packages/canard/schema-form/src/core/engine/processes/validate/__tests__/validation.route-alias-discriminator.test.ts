import { expect, it } from 'vitest';

import { observeRouting } from './fixtures/routeOracle/observeRouting';
import { routeOracleValidators } from './fixtures/routeOracle/routeOracleValidators';

/** Two alias chains share the discriminator path and each rejects the loaded value. */
const schema = {
  type: 'object',
  controls: { discriminator: 'kind' },
  properties: { kind: { type: 'string' }, value: { type: 'string' } },
  oneOf: [{ $ref: '#/definitions/first' }, { $ref: '#/definitions/second' }],
  definitions: {
    first: { $ref: '#/definitions/firstBody' },
    second: { $ref: '#/definitions/secondBody' },
    firstBody: {
      properties: { kind: { const: 'x' }, value: { pattern: '^x' } },
    },
    secondBody: {
      properties: { kind: { const: 'y' }, value: { minLength: 5 } },
    },
  },
};

it.each(routeOracleValidators)(
  'records discriminator and value issue placement when both union branches are alias chains under $name',
  async (config) => {
    const { truth, shown, written } = await observeRouting(
      schema,
      { kind: 'x', value: 'abc' },
      config,
    );
    const isSeparate = config.name.endsWith('-separate');
    const first = isSeparate ? '#' : '#/definitions/first';
    const second = isSeparate ? '#' : '#/definitions/second';
    expect(written).toEqual([
      '["","oneOf",null,"#/oneOf"]',
      `["/kind","const",null,"${second}/properties/kind/const"]`,
      `["/value","minLength",null,"${second}/properties/value/minLength"]`,
      `["/value","pattern",null,"${first}/properties/value/pattern"]`,
    ]);
    expect(truth).toEqual([
      ' oneOf {"passingSchemas":null}',
      '/value pattern {"pattern":"^x"}',
    ]);
    expect(shown).toEqual([
      ' oneOf {"passingSchemas":null}',
      ...(isSeparate ? ['/kind const {"allowedValue":"y"}'] : []),
      '/value pattern {"pattern":"^x"}',
    ]);
  },
);
