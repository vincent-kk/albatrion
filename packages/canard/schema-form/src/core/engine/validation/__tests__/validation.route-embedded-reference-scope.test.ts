import { createValidator as createAjv6Validator } from '@canard/schema-form-ajv6-plugin';
import {
  plugin as ajv2019,
  createValidator as createAjv2019Validator,
} from '@canard/schema-form-ajv8-plugin/2019';
import Ajv2019 from 'ajv/dist/2019.js';
import { createRequire } from 'node:module';
import { expect, it } from 'vitest';

import { readFieldNodeErrors } from '../utils/read/readFieldNodeErrors';
import { routeValidationIssues } from '../utils/route/routeValidationIssues';
import { runFieldNodeValidation } from '../utils/run/runFieldNodeValidation';
import { createRoutingTree } from './fixtures/createRoutingTree';
import {
  DRAFT_04_META_SCHEMA,
  type RouteOracleValidator,
  draft04RouteOracleValidator,
  routeOracleValidators,
} from './fixtures/routeOracle/routeOracleValidators';

/** CommonJS resolution starts at this test and follows the plugin's AJV dependency. */
const resolvePlugin = createRequire(import.meta.url).resolve;
/** Loads AJV 6 and its draft-04 meta-schema from the same installation. */
const requireAjv6 = createRequire(
  resolvePlugin('@canard/schema-form-ajv6-plugin'),
);
/** Constructor of the AJV instance accepted by the legacy plugin factory. */
const Ajv6: new (options: object) => Parameters<typeof createAjv6Validator>[0] =
  requireAjv6('ajv');

/** Routing matrix plus the shipped 2019-09 entry point and AJV 6 draft-04. */
const configurations: readonly RouteOracleValidator[] = [
  ...routeOracleValidators,
  {
    name: 'ajv8-2019',
    dialect: 'draft-07',
    create: () => ajv2019.validator,
  },
  {
    name: 'ajv8-2019-separate',
    dialect: 'draft-07',
    create: () =>
      createAjv2019Validator(
        new Ajv2019({
          allErrors: true,
          strict: false,
          validateFormats: false,
          allowUnionTypes: true,
          multipleOfPrecision: 9,
          inlineRefs: false,
        }),
      ),
  },
  draft04RouteOracleValidator,
  {
    name: 'ajv6-draft-04-separate',
    dialect: 'draft-07',
    create: () => {
      const instance = new Ajv6({
        allErrors: true,
        verbose: true,
        format: false,
        schemaId: 'auto',
        inlineRefs: false,
      });
      instance.addMetaSchema(
        requireAjv6('ajv/lib/refs/json-schema-draft-04.json'),
      );
      return {
        ...createAjv6Validator(instance),
        dialect: DRAFT_04_META_SCHEMA,
      };
    },
  },
];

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

it.each(configurations)(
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
