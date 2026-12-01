import { expect, it } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';

import { blueprint } from '../../blueprint';
import { createReferenceResolver } from '../utils/references/createReferenceResolver';

/** Constraint found if the holder falls back to the document root. */
const rootTarget = { type: 'string', pattern: '^root$' };
/** Constraint owned by the innermost resource. */
const innerTarget = { type: 'string', pattern: '^inner$' };
/** Constraint owned by the outer resource of a nested pair. */
const outerTarget = { type: 'string', pattern: '^outer$' };
/** Fragment reference authored relative to the enclosing resource. */
const fragmentReader = { allOf: [{ $ref: '#/definitions/T' }] };
/** Resource shadowing the root's definition of T. */
const resource = {
  $id: 'inner.json',
  definitions: { T: innerTarget },
  ...fragmentReader,
};

it.each([
  {
    name: 'an embedded resource under an extension',
    reference: '#/x-defs/R',
    holder: '#/x-defs/R/allOf/0',
    document: { 'x-defs': { R: resource } },
    targetPath: '#/x-defs/R/definitions/T',
    target: innerTarget,
  },
  {
    name: 'a holder under an extension inside a registered resource',
    reference: '#/definitions/R/x-holder',
    holder: '#/definitions/R/x-holder/allOf/0',
    document: {
      definitions: {
        T: rootTarget,
        R: {
          $id: 'inner.json',
          definitions: { T: innerTarget },
          'x-holder': fragmentReader,
        },
      },
    },
    targetPath: '#/definitions/R/definitions/T',
    target: innerTarget,
  },
  {
    name: 'nested resources with relative identifiers',
    reference: '#/definitions/R/x-defs/I',
    holder: '#/definitions/R/x-defs/I/allOf/0',
    document: {
      definitions: {
        T: rootTarget,
        R: {
          $id: 'nested/outer.json',
          definitions: { T: outerTarget },
          'x-defs': { I: resource },
        },
      },
    },
    targetPath: '#/definitions/R/x-defs/I/definitions/T',
    target: innerTarget,
  },
  {
    name: 'nested resources with relative identifiers under extensions',
    reference: '#/x-outer/R/x-defs/I',
    holder: '#/x-outer/R/x-defs/I/allOf/0',
    document: {
      'x-outer': {
        R: {
          $id: 'nested/outer.json',
          definitions: { T: outerTarget },
          'x-defs': { I: resource },
        },
      },
    },
    targetPath: '#/x-outer/R/x-defs/I/definitions/T',
    target: innerTarget,
  },
  {
    name: 'a relative URI written in a nested resource',
    nestedReference: 'outer.json#/definitions/T',
    reference: '#/definitions/R/x-defs/I',
    holder: '#/definitions/R/x-defs/I/allOf/0',
    document: {
      definitions: {
        T: rootTarget,
        R: {
          $id: 'nested/outer.json',
          definitions: { T: outerTarget },
          'x-defs': {
            I: {
              ...resource,
              allOf: [{ $ref: 'outer.json#/definitions/T' }],
            },
          },
        },
      },
    },
    targetPath: '#/definitions/R/definitions/T',
    target: outerTarget,
  },
  {
    name: 'a URI that names an embedded resource under an extension',
    reference: 'inner.json#/definitions/T',
    holder: '#/allOf/0',
    nestedReference: 'inner.json#/definitions/T',
    document: {
      'x-defs': { R: { $id: 'inner.json', definitions: { T: innerTarget } } },
    },
    targetPath: '#/x-defs/R/definitions/T',
    target: innerTarget,
  },
  {
    name: 'a pointer traversing a reference holder',
    hasIntermediateReference: true,
    reference: '#/definitions/A/definitions/T',
    holder: '#/allOf/0',
    nestedReference: '#/definitions/A/definitions/T',
    document: {
      definitions: {
        A: {
          $ref: '#/definitions/B',
          definitions: { T: innerTarget },
        },
        B: { definitions: { T: outerTarget } },
      },
    },
    targetPath: '#/definitions/A/definitions/T',
    target: innerTarget,
  },
  {
    name: 'a draft-04 URI under an extension',
    reference: 'inner.json#/definitions/T',
    holder: '#/allOf/0',
    nestedReference: 'inner.json#/definitions/T',
    document: {
      $schema: 'http://json-schema.org/draft-04/schema#',
      id: 'https://reference-scope.invalid/root.json',
      'x-defs': {
        R: { id: 'inner.json', definitions: { T: innerTarget } },
      },
    },
    targetPath: '#/x-defs/R/definitions/T',
    target: innerTarget,
  },
  {
    name: 'a resource under two extension keys',
    reference: '#/components/schemas/R',
    holder: '#/components/schemas/R/allOf/0',
    document: { components: { schemas: { R: resource } } },
    targetPath: '#/components/schemas/R/definitions/T',
    target: innerTarget,
  },
])(
  'binds the authored constraint for $name',
  ({
    reference,
    holder,
    nestedReference,
    document,
    targetPath,
    target,
    hasIntermediateReference,
  }) => {
    const schema = {
      $id: 'https://reference-scope.invalid/root.json',
      definitions: { T: rootTarget },
      allOf: [{ $ref: reference }],
      ...document,
    };
    const { root } = blueprint(schema);

    const constraints = root.declarations
      .filter(({ schema }) => typeof schema === 'object' && 'pattern' in schema)
      .map(({ schema, schemaPath }) => ({ schema, schemaPath }));
    expect(constraints).toEqual([{ schema: target, schemaPath: targetPath }]);
    expect(
      createReferenceResolver(schema)(
        nestedReference ?? '#/definitions/T',
        holder,
      ),
    ).toEqual({
      schema: target,
      schemaPath: targetPath,
      ...(hasIntermediateReference && { hasIntermediateReference }),
    });
  },
);

it.each([
  {
    name: 'a map with a member named $id',
    pointer: '#/x-map/properties/H',
    extension: {
      'x-map': {
        properties: {
          $id: 'inner.json',
          definitions: { T: innerTarget },
          H: fragmentReader,
        },
      },
    },
  },
  {
    name: 'default data',
    pointer: '#/definitions/Data/default/H',
    data: { default: { ...resource, H: fragmentReader } },
  },
  {
    name: 'const data',
    pointer: '#/definitions/Data/const/H',
    data: { const: { ...resource, H: fragmentReader } },
  },
  {
    name: 'enum data',
    pointer: '#/definitions/Data/enum/0/H',
    data: { enum: [{ ...resource, H: fragmentReader }] },
  },
  {
    name: 'examples data',
    pointer: '#/definitions/Data/examples/0/H',
    data: { examples: [{ ...resource, H: fragmentReader }] },
  },
])(
  'refuses a pointer crossing an unread identifier in $name',
  ({ pointer, extension, data }) => {
    const schema = {
      $id: 'https://reference-scope.invalid/root.json',
      definitions: { T: rootTarget, Data: data ?? {} },
      allOf: [{ $ref: pointer }],
      ...extension,
    };

    expect(() => blueprint(schema)).toThrow(
      expect.objectContaining({
        code: FormErrorCode.UnknownJsonSchema,
        details: expect.objectContaining({ reference: pointer }),
      }),
    );
    expect(createReferenceResolver(schema)('inner.json', '#')).toBeNull();
  },
);
