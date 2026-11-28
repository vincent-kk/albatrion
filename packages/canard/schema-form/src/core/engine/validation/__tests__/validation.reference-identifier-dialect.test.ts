import { createValidator, plugin } from '@canard/schema-form-ajv6-plugin';
import { createRequire } from 'node:module';
import { expect, it } from 'vitest';

import { runFieldNodeValidation } from '../utils/run/runFieldNodeValidation';
import { createRoutingTree } from './fixtures/createRoutingTree';
import { DRAFT_04_META_SCHEMA } from './fixtures/routeOracle/routeOracleValidators';

/** Resolves AJV 6 and its draft-04 meta-schema from the legacy plugin's installation. */
const requireAjv6 = createRequire(
  createRequire(import.meta.url).resolve('@canard/schema-form-ajv6-plugin'),
);

/** AJV 6 constructor typed by the instance its validator factory accepts. */
const Ajv6: new (options: object) => Parameters<typeof createValidator>[0] =
  requireAjv6('ajv');

/** The later draft used with a fixed identifier key in both compiler modes. */
const draft07 = 'http://json-schema.org/draft-07/schema#';

/** Make the legacy validator select only the draft-04 key, like the form. */
const createDraft04Validator = () => {
  const instance = new Ajv6({
    allErrors: true,
    verbose: true,
    schemaId: 'id',
  });
  instance.addMetaSchema(requireAjv6('ajv/lib/refs/json-schema-draft-04.json'));
  return createValidator(instance);
};

it.each([
  {
    dialect: draft07,
    nestedKey: 'id',
    keyword: 'definitions',
    pattern: '^root$',
  },
  {
    dialect: draft07,
    nestedKey: '$id',
    keyword: 'definitions',
    pattern: '^inner$',
  },
  { dialect: draft07, nestedKey: 'id', keyword: 'x-defs', pattern: '^root$' },
  { dialect: draft07, nestedKey: '$id', keyword: 'x-defs', pattern: '^inner$' },
  {
    dialect: DRAFT_04_META_SCHEMA,
    nestedKey: 'id',
    keyword: 'definitions',
    pattern: '^inner$',
  },
  {
    dialect: DRAFT_04_META_SCHEMA,
    nestedKey: '$id',
    keyword: 'definitions',
    pattern: '^root$',
  },
  {
    dialect: DRAFT_04_META_SCHEMA,
    nestedKey: 'id',
    keyword: 'x-defs',
    pattern: '^inner$',
  },
  {
    dialect: DRAFT_04_META_SCHEMA,
    nestedKey: '$id',
    keyword: 'x-defs',
    pattern: '^root$',
  },
])(
  'binds $pattern for $nestedKey below $keyword in $dialect',
  async ({ dialect, nestedKey, keyword, pattern }) => {
    const isDraft04 = dialect === DRAFT_04_META_SCHEMA;
    const validator = isDraft04 ? createDraft04Validator() : plugin.validator;
    const rootKey = isDraft04 ? 'id' : '$id';
    const resource = {
      $schema: isDraft04 ? draft07 : DRAFT_04_META_SCHEMA,
      definitions: {
        in: {
          [nestedKey]: 'inner.json',
          definitions: { T: { type: 'string', pattern: '^inner$' } },
          h: { $ref: '#/definitions/T' },
        },
      },
    };
    const root = createRoutingTree({
      jsonSchema: {
        $schema: dialect,
        [rootKey]: 'https://reference-dialect.invalid/root.json',
        type: 'object',
        properties: {
          value: { $ref: `#/${keyword}/resource/definitions/in/h` },
        },
        definitions: {
          T: { type: 'string', pattern: '^root$' },
          ...(keyword === 'definitions' && { resource }),
        },
        ...(keyword === 'x-defs' && { 'x-defs': { resource } }),
      },
      defaultValue: { value: 'neither' },
      validator,
    });

    expect(await runFieldNodeValidation(root)).toEqual([
      expect.objectContaining({
        dataPath: '/value',
        keyword: 'pattern',
        details: { pattern },
      }),
    ]);
    expect(root.__childrenByName__?.value?.__schema__.schema).toMatchObject({
      pattern,
    });
  },
);
