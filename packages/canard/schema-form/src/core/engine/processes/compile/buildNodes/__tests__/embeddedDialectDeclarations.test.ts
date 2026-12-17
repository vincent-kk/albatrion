import { expect, it } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';

import { blueprint } from '../../blueprint';

/** Root target used when the extension cannot switch the identifier key. */
const rootTarget = { type: 'string', pattern: '^root$' };
/** Target under an identifier using the active dialect's key. */
const innerTarget = { type: 'string', pattern: '^inner$' };

it.each([
  { key: 'id', pattern: '^root$', path: '#/definitions/T' },
  { key: '$id', pattern: '^inner$', path: '#/x-sub/in/definitions/T' },
])(
  'inherits the document dialect for $key under an extension',
  ({ key, pattern, path }) => {
    const schema = {
      $schema: 'http://json-schema.org/draft-07/schema#',
      $id: 'https://reference-scope.invalid/root.json',
      definitions: { T: rootTarget },
      'x-sub': {
        $schema: 'http://json-schema.org/draft-04/schema#',
        in: {
          [key]: 'inner.json',
          definitions: { T: innerTarget },
          h: { $ref: '#/definitions/T' },
        },
      },
      allOf: [{ $ref: '#/x-sub/in/h' }],
    };

    const { root } = blueprint(schema);
    expect(
      root.declarations.flatMap(({ schema: declaration, schemaPath }) =>
        typeof declaration === 'object' && 'pattern' in declaration
          ? [{ pattern: declaration.pattern, path: schemaPath }]
          : [],
      ),
    ).toEqual([{ pattern, path }]);
  },
);

it.each([
  {
    rootDraft: 'draft-07',
    rootKey: '$id',
    embeddedDraft: 'draft-04',
    unreadKey: 'id',
    guidance:
      "The reference must identify a resource in the authored document. The root schema's dialect selects '$id' as the identifier key, so 'id' does not identify a resource in this document.",
  },
  {
    rootDraft: 'draft-04',
    rootKey: 'id',
    embeddedDraft: 'draft-07',
    unreadKey: '$id',
    guidance:
      "The reference must identify a resource in the authored document. The root schema's dialect selects 'id' as the identifier key, so '$id' does not identify a resource in this document.",
  },
])(
  'explains why a URI reference cannot reach an embedded resource declared with $unreadKey',
  ({ rootDraft, rootKey, embeddedDraft, unreadKey, guidance }) => {
    const schema = {
      $schema: `http://json-schema.org/${rootDraft}/schema#`,
      [rootKey]: 'https://reference-scope.invalid/root.json',
      definitions: {
        resource: {
          $schema: `http://json-schema.org/${embeddedDraft}/schema#`,
          [unreadKey]: 'inner.json',
          definitions: { T: innerTarget },
        },
      },
      allOf: [{ $ref: 'inner.json#/definitions/T' }],
    };

    expect(() => blueprint(schema)).toThrow(
      expect.objectContaining({
        code: FormErrorCode.UnknownJsonSchema,
        message: `UNKNOWN_JSON_SCHEMA at #/allOf/0; ${guidance}`,
      }),
    );
  },
);
