import { expect, it } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';

import { runFieldNodeValidation } from '../utils/run/runFieldNodeValidation';
import { createRoutingTree } from './fixtures/createRoutingTree';
import { referenceScopeValidators } from './fixtures/routeOracle/referenceScopeValidators';
import { DRAFT_04_META_SCHEMA } from './fixtures/routeOracle/routeOracleValidators';

/** AJV 6 accepts distinct authored objects with the same URI. */
const ajv6Validators = referenceScopeValidators.filter(({ name }) =>
  name.startsWith('ajv6'),
);

/**
 * Author separate copies of a resource addressed by an absolute identifier.
 * @param dialect - Draft-04 uses id, whereas the other test instances use $id.
 * @param secondPattern - Constraint in the second copy to compare with the first.
 * @returns A form with a field bound by URI to the copies' nested target.
 */
const createSchema = (dialect: string | undefined, secondPattern: string) => {
  const identifier = dialect === DRAFT_04_META_SCHEMA ? 'id' : '$id';
  return {
    $schema: dialect ?? 'http://json-schema.org/draft-07/schema#',
    [identifier]: 'https://shared-identifier.invalid/root.json',
    type: 'object',
    properties: { value: { $ref: 'copy.json#/definitions/T' } },
    definitions: {
      first: {
        [identifier]: 'copy.json',
        definitions: { T: { type: 'string', pattern: '^inner$' } },
      },
      second: {
        [identifier]: 'copy.json',
        definitions: { T: { type: 'string', pattern: secondPattern } },
      },
    },
  };
};

it.each(ajv6Validators)(
  '$name validates the same constraint the form binds by URI through equal copies',
  async ({ create }) => {
    const validator = create();
    const root = createRoutingTree({
      jsonSchema: createSchema(validator.dialect, '^inner$'),
      defaultValue: { value: 'other' },
      validator,
    });

    expect(root.__childrenByName__?.value?.__schema__.schema).toMatchObject({
      pattern: '^inner$',
    });
    expect(await runFieldNodeValidation(root)).toEqual([
      expect.objectContaining({
        dataPath: '/value',
        keyword: 'pattern',
        details: { pattern: '^inner$' },
      }),
    ]);
  },
);

it.each(ajv6Validators)(
  '$name cannot give a followed URI to copies with different constraints',
  ({ create }) => {
    const validator = create();

    expect(() =>
      createRoutingTree({
        jsonSchema: createSchema(validator.dialect, '^other$'),
        validator,
      }),
    ).toThrow(
      expect.objectContaining({
        code: FormErrorCode.UnknownJsonSchema,
        message: expect.stringMatching(
          /(?=.*#\/definitions\/first)(?=.*#\/definitions\/second)/,
        ),
      }),
    );
  },
);
