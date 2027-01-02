import { expect, it } from 'vitest';

import { readFieldNodeErrors } from '../utils/read/readFieldNodeErrors';
import { routeValidationIssues } from '../utils/route/routeValidationIssues';
import { runFieldNodeValidation } from '../utils/run/runFieldNodeValidation';
import { createRoutingTree } from './fixtures/createRoutingTree';
import { referenceScopeValidators } from './fixtures/routeOracle/referenceScopeValidators';
import { DRAFT_04_META_SCHEMA } from './fixtures/routeOracle/routeOracleValidators';

/**
 * Define a union whose selected reference crosses an extension at the resource or holder.
 * @param isHolderUnderExtension - Whether the resource itself sits under a schema keyword.
 * @param dialect - Validator dialect URI, used to choose the identifier keyword.
 * @returns A mounted-field schema with distinct root, selected and unselected constraints.
 */
const createSchema = (
  isHolderUnderExtension: boolean,
  dialect: string | undefined,
) => {
  const identifier = dialect === DRAFT_04_META_SCHEMA ? 'id' : '$id';
  const reader = { allOf: [{ $ref: '#/definitions/T' }] };
  const resource = {
    [identifier]: 'https://reference-scope.invalid/embedded.json',
    definitions: { T: { pattern: '^selected$' } },
  };
  const target = isHolderUnderExtension
    ? '#/definitions/R/x-holder'
    : '#/x-defs/R';

  return {
    ...(dialect && { $schema: dialect }),
    type: 'object',
    controls: { discriminator: 'kind' },
    properties: { kind: { type: 'string' }, value: { type: 'string' } },
    oneOf: [
      { properties: { kind: { enum: ['other'] }, value: { minLength: 3 } } },
      {
        properties: { kind: { enum: ['selected'] }, value: { $ref: target } },
      },
    ],
    definitions: {
      T: { maxLength: 5 },
      ...(isHolderUnderExtension && {
        R: { ...resource, 'x-holder': reader },
      }),
    },
    ...(isHolderUnderExtension
      ? {}
      : { 'x-defs': { R: { ...resource, ...reader } } }),
  };
};

it.each(referenceScopeValidators)(
  'shows only the selected resource constraint on the field under $name',
  async ({ create }) => {
    const validator = create();
    for (const isHolderUnderExtension of [false, true]) {
      const root = createRoutingTree({
        jsonSchema: createSchema(isHolderUnderExtension, validator.dialect),
        defaultValue: { kind: 'selected', value: 'a' },
        validator,
      });
      const field = root.__childrenByName__?.value;
      expect(field?.path).toBe('/value');

      const issues = (await runFieldNodeValidation(root)) ?? [];
      expect(
        issues
          .filter(({ dataPath }) => dataPath === '/value')
          .map(({ keyword }) => keyword)
          .sort(),
      ).toEqual(['minLength', 'pattern']);
      routeValidationIssues([root], issues);

      expect
        .soft(
          field &&
            readFieldNodeErrors(field).map(({ keyword, details }) => ({
              keyword,
              details,
            })),
          isHolderUnderExtension
            ? 'holder under extension'
            : 'resource under extension',
        )
        .toEqual([{ keyword: 'pattern', details: { pattern: '^selected$' } }]);
    }
  },
);
