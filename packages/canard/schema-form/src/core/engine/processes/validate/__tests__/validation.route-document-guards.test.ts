import { expect, it } from 'vitest';

import type { BlueprintSchema } from '../../../structures/blueprint';
import { readRouteIndex } from '../utils/route/isOffUnionBranchIssue/readRouteIndex';
import { createRoutingTree } from './fixtures/createRoutingTree';
import { observeRouting } from './fixtures/routeOracle/observeRouting';
import {
  DRAFT_04_META_SCHEMA,
  draft04RouteOracleValidator,
} from './fixtures/routeOracle/routeOracleValidators';

/**
 * Read the open roots of a document through the original blueprint boundary.
 * @param schema - Authored document with the guard's keywords in data positions.
 * @returns Canonical roots opened by routing or null when the document hides nothing.
 */
const readOpenRoots = (schema: BlueprintSchema) =>
  readRouteIndex(createRoutingTree({ jsonSchema: schema }).runtime.blueprint)
    .openRoots;

it('keeps every issue when example data holds a dynamic reference', () => {
  expect(
    readOpenRoots({ type: 'string', examples: [{ $dynamicRef: '#a' }] }),
  ).toBeNull();
});

it('keeps every issue when example data holds a recursive reference', () => {
  expect(
    readOpenRoots({ type: 'string', examples: [[{ $recursiveRef: '#' }]] }),
  ).toBeNull();
});

it('keeps every issue when an embedded identifier is absent from the resource index', () => {
  expect(
    readOpenRoots({
      type: 'string',
      examples: [{ $id: 'https://route-oracle.invalid/example' }],
    }),
  ).toBeNull();
});

it('reads the identifier of a draft-04 document using id', () => {
  expect(
    readOpenRoots({
      $schema: DRAFT_04_META_SCHEMA,
      type: 'string',
      examples: [{ id: 'https://route-oracle.invalid/legacy-example' }],
    }),
  ).toBeNull();
});

it.each([
  { container: 'definitions', shown: ['/value minLength {"limit":3}'] },
  {
    container: 'x-annotations',
    shown: ['/value minLength {"limit":3}'],
  },
])(
  'routes branch issues from a draft-04 root with a resource candidate under $container',
  async ({ container, shown }) => {
    const branches = [
      { properties: { kind: { enum: ['x'] }, value: { minLength: 3 } } },
      { properties: { kind: { enum: ['y'] }, value: { pattern: '^y' } } },
    ];
    const schema = {
      $schema: DRAFT_04_META_SCHEMA,
      type: 'object',
      controls: { discriminator: 'kind' },
      properties: { kind: { type: 'string' }, value: { type: 'string' } },
      [container]: {
        ...(container === 'x-annotations'
          ? { $schema: 'http://json-schema.org/draft-07/schema#' }
          : {}),
        resource: { id: 'https://route-oracle.invalid/legacy-resource' },
      },
      oneOf: branches,
    };
    const observation = await observeRouting(
      schema,
      { kind: 'x', value: 'a' },
      draft04RouteOracleValidator,
      undefined,
      { ...schema, oneOf: branches.slice(0, 1) },
    );

    expect(
      observation.written.filter((issue) =>
        issue.startsWith('["/value","pattern",'),
      ),
    ).toHaveLength(1);
    expect(
      observation.truth.filter((issue) => issue.startsWith('/value ')),
    ).toEqual(['/value minLength {"limit":3}']);
    expect(
      observation.shown.filter((issue) => issue.startsWith('/value ')),
    ).toEqual(shown);
  },
);

it('opens the target of a local reference in data outside the keyword walk', () => {
  expect(
    readOpenRoots({
      type: 'string',
      examples: [{ $ref: '#/definitions/leaf' }, { $ref: '#unknown' }],
      definitions: { leaf: { type: 'string', minLength: 5 } },
    }),
  ).toEqual(new Set(['#/definitions/leaf']));
});

it('keeps the document closed when a reference outside the keyword walk cannot resolve', () => {
  expect(
    readOpenRoots({
      type: 'string',
      examples: [{ $ref: '#unknown' }],
    }),
  ).toEqual(new Set());
});

it.each([
  { name: 'a map member', extension: { properties: { $id: 'inner.json' } } },
  {
    name: 'a dependentSchemas member',
    extension: { dependentSchemas: { $id: 'inner.json' } },
  },
  { name: 'a $defs member', extension: { $defs: { $id: 'inner.json' } } },
  { name: 'default data', extension: { default: { $id: 'inner.json' } } },
  { name: 'const data', extension: { const: { $id: 'inner.json' } } },
  { name: 'enum data', extension: { enum: [{ $id: 'inner.json' }] } },
  { name: 'examples data', extension: { examples: [{ $id: 'inner.json' }] } },
])('keeps all issues for an identifier in $name', ({ extension }) => {
  expect(
    readOpenRoots({
      type: 'string',
      'x-container': extension,
      definitions: { resource: { $id: 'inner.json', type: 'string' } },
      $ref: '#/definitions/resource',
    }),
  ).toBeNull();
});
