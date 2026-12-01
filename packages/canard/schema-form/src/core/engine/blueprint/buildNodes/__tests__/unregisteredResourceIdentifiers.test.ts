import { expect, it } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';

import { blueprint } from '../../blueprint';
import { createReferenceResolver } from '../utils/references/createReferenceResolver';

/** Root target of the local reference written below an unread identifier. */
const target = { type: 'string', pattern: '^root$' };
/** Resource holder used in the data counterexamples. */
const reader = { $ref: '#/definitions/T' };
/** Root that lets each example reach its holder through a followed reference. */
const document = {
  $schema: 'http://json-schema.org/draft-07/schema#',
  $id: 'https://reference-scope.invalid/root.json',
  type: 'string',
  definitions: { T: target },
};

/** Map envelopes and dialects for which an identifier-shaped map member is unread. */
const envelopes = [
  { keyword: 'dependentSchemas', draft: '07', identifier: '$id' },
  { keyword: 'dependentSchemas', draft: '04', identifier: 'id' },
  { keyword: '$defs', draft: '07', identifier: '$id' },
  { keyword: '$defs', draft: '04', identifier: 'id' },
];

it.each(envelopes)(
  'refuses a followed pointer through an identifier in $keyword under draft-$draft',
  ({ keyword, draft, identifier }) => {
    const path = '#/' + keyword;
    const reference = path + '/h';
    const schema = {
      type: document.type,
      $schema: `http://json-schema.org/draft-${draft}/schema#`,
      [identifier]: document.$id,
      definitions: document.definitions,
      [keyword]: { [identifier]: 'inner.json', h: reader },
      allOf: [{ $ref: reference }],
    };

    expect(() => blueprint(schema)).toThrow(
      expect.objectContaining({
        code: FormErrorCode.UnknownJsonSchema,
        details: expect.objectContaining({
          reference,
          unregisteredIdentifierPath: path,
        }),
      }),
    );
  },
);

it.each([
  { keyword: 'const', isArray: false },
  { keyword: 'enum', isArray: true },
  { keyword: 'default', isArray: false },
  { keyword: 'examples', isArray: true },
])(
  'refuses a followed pointer through a resource alias in $keyword data',
  ({ keyword, isArray }) => {
    const data = { $id: 'other.json', h: reader };
    const path = '#/definitions/Data/' + keyword + (isArray ? '/0' : '');
    const reference = path + '/h';
    const schema = {
      ...document,
      definitions: {
        ...document.definitions,
        o: { $id: 'other.json', definitions: { T: { pattern: '^other$' } } },
        Data: { [keyword]: isArray ? [data] : data },
      },
      allOf: [{ $ref: reference }],
    };

    expect(() => blueprint(schema)).toThrow(
      expect.objectContaining({
        code: FormErrorCode.UnknownJsonSchema,
        details: expect.objectContaining({
          reference,
          unregisteredIdentifierPath: path,
        }),
      }),
    );
  },
);

it('refuses a pointer landing on an object with an unread identifier', () => {
  const path = '#/definitions/Data/default';
  const schema = {
    ...document,
    definitions: {
      ...document.definitions,
      Data: { default: { $id: 'inner.json', type: 'string' } },
    },
    $ref: path,
  };

  expect(() => blueprint(schema)).toThrow(
    expect.objectContaining({
      code: FormErrorCode.UnknownJsonSchema,
      details: expect.objectContaining({
        reference: path,
        unregisteredIdentifierPath: path,
      }),
    }),
  );
});

it('refuses to resolve a reference whose holder is below an unread identifier', () => {
  const schema = {
    ...document,
    definitions: {
      ...document.definitions,
      Data: { examples: [{ $id: 'inner.json', h: reader }] },
    },
  };
  const resolve = createReferenceResolver(schema);
  expect(resolve(reader.$ref, '#/definitions/Data/examples/0/h')).toBeNull();
  expect(resolve(reader.$ref, '#')).toEqual({
    schema: target,
    schemaPath: '#/definitions/T',
  });
});
