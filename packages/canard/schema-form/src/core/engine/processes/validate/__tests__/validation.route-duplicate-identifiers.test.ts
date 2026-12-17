import { expect, it } from 'vitest';

import type { BlueprintSchema } from '../../../structures/blueprint';
import { observeRouting } from './fixtures/routeOracle/observeRouting';
import { routeOracleValidators } from './fixtures/routeOracle/routeOracleValidators';

/** The same resource URI on two independently authored objects. */
const identifier = 'https://route-oracle.invalid/shared-field';
/** AJV 6 configurations that compile resources sharing an identifier at schema positions. */
const ajv6Validators = routeOracleValidators.filter(
  ({ name }) => name === 'ajv6' || name === 'ajv6-separate',
);

it.each(ajv6Validators)(
  '$name validates equal copies at their own fields',
  async (config) => {
    const home = { $id: identifier, type: 'string', minLength: 3 };
    const schema = {
      type: 'object',
      properties: { home, work: { ...home } },
    };
    const value = { home: 'x', work: 'y' };
    const observation = await observeRouting(
      schema,
      value,
      config,
      undefined,
      schema,
    );

    expect(observation.shown).toEqual([
      '/home minLength {"limit":3}',
      '/work minLength {"limit":3}',
    ]);
  },
);

it.each(ajv6Validators)(
  '$name validates distinct constraints at their own fields despite a shared identifier',
  async (config) => {
    const schema = {
      type: 'object',
      properties: {
        home: { $id: identifier, type: 'string', minLength: 3 },
        work: { $id: identifier, type: 'string', pattern: '^w' },
      },
    };
    const value = { home: 'w', work: 'home' };
    const observation = await observeRouting(
      schema,
      value,
      config,
      undefined,
      schema,
    );

    expect(observation.shown).toEqual([
      '/home minLength {"limit":3}',
      '/work pattern {"pattern":"^w"}',
    ]);
  },
);

it.each(routeOracleValidators)(
  '$name keeps unselected-branch issues visible when no reference uses the shared identifier',
  async (config) => {
    const selected = {
      properties: { kind: { enum: ['x'] }, value: { minLength: 3 } },
    };
    const schema: BlueprintSchema = {
      type: 'object',
      controls: { discriminator: 'kind' },
      properties: {
        kind: { type: 'string' },
        value: { type: 'string' },
        note: { $ref: '#/properties/kind' },
      },
      oneOf: [
        selected,
        { properties: { kind: { enum: ['y'] }, value: { pattern: '^y' } } },
      ],
      'x-resources': [
        { $id: identifier, type: 'string' },
        { $id: identifier, type: 'number' },
      ],
    };
    const observation = await observeRouting(
      schema,
      { kind: 'x', value: 'a' },
      config,
      undefined,
      { ...schema, oneOf: [selected] },
    );

    expect(
      observation.truth.filter((issue) => issue.startsWith('/value ')),
    ).toEqual(['/value minLength {"limit":3}']);
    expect(
      observation.shown.filter((issue) => issue.startsWith('/value ')),
    ).toEqual([
      '/value minLength {"limit":3}',
      '/value pattern {"pattern":"^y"}',
    ]);
  },
);
