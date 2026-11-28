import { expect, it } from 'vitest';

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
