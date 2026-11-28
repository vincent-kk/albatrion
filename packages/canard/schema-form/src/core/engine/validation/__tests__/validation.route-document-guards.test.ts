import { expect, it } from 'vitest';

import type { BlueprintSchema } from '../../blueprint';
import { readRouteIndex } from '../utils/route/isOffUnionBranchIssue/readRouteIndex';
import { createRoutingTree } from './fixtures/createRoutingTree';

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
      $schema: 'http://json-schema.org/draft-04/schema#',
      type: 'string',
      examples: [{ id: 'https://route-oracle.invalid/legacy-example' }],
    }),
  ).toBeNull();
});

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
