import { createValidator as createAjv6Validator } from '@canard/schema-form-ajv6-plugin';
import {
  plugin as ajv2019,
  createValidator as createAjv2019Validator,
} from '@canard/schema-form-ajv8-plugin/2019';
import Ajv2019 from 'ajv/dist/2019.js';
import { createRequire } from 'node:module';

import {
  DRAFT_04_META_SCHEMA,
  type RouteOracleValidator,
  draft04RouteOracleValidator,
  routeOracleValidators,
} from './routeOracleValidators';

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
export const referenceScopeValidators: readonly RouteOracleValidator[] = [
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
