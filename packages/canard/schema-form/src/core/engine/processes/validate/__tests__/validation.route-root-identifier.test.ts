import { expect, it } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';

import { createRoutingTree } from './fixtures/createRoutingTree';
import { observeRouting } from './fixtures/routeOracle/observeRouting';
import { referenceScopeValidators } from './fixtures/routeOracle/referenceScopeValidators';
import { DRAFT_04_META_SCHEMA } from './fixtures/routeOracle/routeOracleValidators';

/** The document identifier repeated on a different embedded object. */
const rootIdentifier = 'https://root-identifier.invalid/root.json';
/** AJV 6 configurations that compile documents with a copy of the root identifier. */
const ajv6Validators = referenceScopeValidators.filter(({ name }) =>
  name.startsWith('ajv6'),
);

it.each(ajv6Validators)(
  '$name binds root references and keeps every branch issue with an embedded root identifier',
  async (config) => {
    const dialect = config.create().dialect;
    const key = dialect === DRAFT_04_META_SCHEMA ? 'id' : '$id';
    const selected = {
      properties: {
        kind: { enum: ['selected'] },
        value: { $ref: '#/definitions/T' },
      },
    };
    const schema = {
      $schema: dialect ?? 'http://json-schema.org/draft-07/schema#',
      [key]: rootIdentifier,
      type: 'object',
      controls: { discriminator: 'kind' },
      properties: {
        kind: { type: 'string' },
        value: { type: 'string' },
        note: { $ref: rootIdentifier + '#/definitions/T' },
      },
      definitions: {
        T: { type: 'string', pattern: '^root$' },
        copy: {
          [key]: rootIdentifier + '#',
          definitions: { T: { type: 'string', pattern: '^copy$' } },
        },
      },
      oneOf: [
        selected,
        {
          properties: {
            kind: { enum: ['other'] },
            value: { maxLength: 1 },
          },
        },
      ],
    };
    const value = { kind: 'selected', value: 'zz', note: 'zz' };
    const root = createRoutingTree({ jsonSchema: schema, defaultValue: value });
    for (const name of ['value', 'note'])
      expect(root.__childrenByName__?.[name]?.__schema__.schema).toMatchObject({
        pattern: '^root$',
      });

    const observation = await observeRouting(schema, value, config, undefined, {
      ...schema,
      oneOf: [selected],
    });

    expect(observation.truth.filter((issue) => issue.startsWith('/'))).toEqual([
      '/note pattern {"pattern":"^root$"}',
      '/value pattern {"pattern":"^root$"}',
    ]);
    expect(observation.shown.filter((issue) => issue.startsWith('/'))).toEqual([
      '/kind enum {"allowedValues":["other"]}',
      '/note pattern {"pattern":"^root$"}',
      '/value maxLength {"limit":1}',
      '/value pattern {"pattern":"^root$"}',
    ]);
  },
);

it('refuses a reference whose holder is inside the embedded copy of the root identifier', () => {
  expect(() =>
    createRoutingTree({
      jsonSchema: {
        $id: rootIdentifier,
        type: 'object',
        definitions: { T: { type: 'string' } },
        properties: {
          copy: {
            $id: rootIdentifier,
            type: 'object',
            properties: { value: { $ref: '#/definitions/T' } },
          },
        },
      },
    }),
  ).toThrow(
    expect.objectContaining({
      code: FormErrorCode.UnknownJsonSchema,
      message: expect.stringContaining(
        'The reference crosses an unread resource identifier at #/properties/copy.',
      ),
    }),
  );
});
