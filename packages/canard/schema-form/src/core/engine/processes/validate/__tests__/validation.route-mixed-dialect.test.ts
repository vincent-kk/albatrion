import { expect, it } from 'vitest';

import { readFieldNodeErrors } from '../utils/read/readFieldNodeErrors';
import { routeValidationIssues } from '../utils/route/routeValidationIssues';
import { runFieldNodeValidation } from '../utils/run/runFieldNodeValidation';
import { createRoutingTree } from './fixtures/createRoutingTree';
import { referenceScopeValidators } from './fixtures/routeOracle/referenceScopeValidators';
import { DRAFT_04_META_SCHEMA } from './fixtures/routeOracle/routeOracleValidators';

/** Configurations with a fixed identifier key. The two draft-04 fixtures use schemaId: 'auto'. */
const fixedIdentifierValidators = referenceScopeValidators.filter(
  ({ name }) => !name.startsWith('ajv6-draft-04'),
);

it.each(fixedIdentifierValidators)(
  '$name shows the root constraint used by the selected mixed-dialect branch',
  async ({ name, create }) => {
    const validator = create();
    const root = createRoutingTree({
      jsonSchema: {
        $schema: validator.dialect ?? 'http://json-schema.org/draft-07/schema#',
        $id: 'https://mixed-dialect.invalid/root.json',
        definitions: {
          T: { pattern: '^selected$' },
          S: {
            $schema: DRAFT_04_META_SCHEMA,
            definitions: {
              in: {
                id: 'inner.json',
                definitions: { T: { maxLength: 5 } },
                h: { $ref: '#/definitions/T' },
              },
            },
          },
        },
        type: 'object',
        controls: { discriminator: 'kind' },
        properties: { kind: { type: 'string' }, value: { type: 'string' } },
        oneOf: [
          {
            properties: {
              kind: { enum: ['other'] },
              value: { $ref: '#/definitions/T' },
            },
          },
          {
            properties: {
              kind: { enum: ['selected'] },
              value: { $ref: '#/definitions/S/definitions/in/h' },
            },
          },
        ],
      },
      defaultValue: { kind: 'selected', value: 'zz' },
      validator,
    });
    const field = root.__childrenByName__?.value;
    expect
      .soft(field?.__schema__.schema)
      .toMatchObject({ pattern: '^selected$' });
    const issues = (await runFieldNodeValidation(root)) ?? [];
    expect(
      issues
        .filter(({ dataPath }) => dataPath === '/value')
        .map(({ keyword }) => keyword),
      // Separate compilation gives both references the location of their target, so the two errors are one.
    ).toEqual(name.endsWith('-separate') ? ['pattern'] : ['pattern', 'pattern']);
    routeValidationIssues([root], issues);

    expect(field && readFieldNodeErrors(field)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          keyword: 'pattern',
          details: { pattern: '^selected$' },
        }),
      ]),
    );
  },
);
