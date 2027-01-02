import { expect, it } from 'vitest';

import type { BlueprintSchema } from '../../../structures/blueprint';
import { createRoutingTree } from './fixtures/createRoutingTree';
import { observeRouting } from './fixtures/routeOracle/observeRouting';
import {
  type RouteOracleDialect,
  routeOracleValidators,
} from './fixtures/routeOracle/routeOracleValidators';

/** An authored shape, the hand-specialised truth, and the expected validator result. */
interface ReferenceShape {
  /** Describes the route that can raise a real issue. */
  readonly name: string;
  /** Original document with both branches. */
  readonly schema: BlueprintSchema;
  /** Hand-specialised document retaining the selected branch's actual constraints. */
  readonly truth: BlueprintSchema;
  /** Form load input. */
  readonly value: unknown;
  /** Sole issue in the truth, including its evaluated instance path, or null for a compiler refusal. */
  readonly issue: string | null;
  /** Exact schema location and instance path written by this validator when measured. */
  readonly written?: readonly string[];
}

/** Failure of the real minimum-length constraint at the displayed field. */
const B_TOO_SHORT = '/b minLength {"limit":5}';

/**
 * Root additional properties apply a definition also reached by the unselected branch.
 * @param isBranchKept - Whether to include the unselected branch in the document.
 * @param hasChain - Whether the open target has a sibling keyword and refers to the failing definition.
 * @returns Authored schema or the hand-specialised schema.
 */
const additionalHost = (isBranchKept: boolean, hasChain: boolean) => ({
  type: 'object',
  controls: { discriminator: 'a' },
  additionalProperties: {
    $ref: hasChain ? '#/definitions/A' : '#/definitions/B',
  },
  definitions: {
    A: { $ref: '#/definitions/B', type: 'string' },
    B: { type: 'string', minLength: 5 },
  },
  oneOf: [
    {
      properties: {
        a: { type: 'string', const: 'hello' },
        b: { type: 'string' },
      },
    },
    ...(isBranchKept
      ? [
          {
            properties: {
              a: { const: 'world' },
              b: { $ref: '#/additionalProperties' },
            },
          },
        ]
      : []),
  ],
});

/**
 * Root additional properties apply the root schema again at the child.
 * @param isBranchKept - Whether to include the unselected branch in the document.
 * @returns Authored schema or the hand-specialised schema.
 */
const recursiveHost = (isBranchKept: boolean) => ({
  type: 'object',
  controls: { discriminator: 'tag' },
  properties: { tag: { type: 'string' }, a: { type: 'string', minLength: 5 } },
  additionalProperties: { $ref: '#' },
  oneOf: [
    {
      properties: {
        tag: { const: 'yes' },
        b: {
          type: 'object',
          properties: { a: { type: 'string' }, tag: { type: 'string' } },
        },
      },
    },
    ...(isBranchKept
      ? [
          {
            properties: {
              tag: { const: 'no' },
              b: { $ref: '#/additionalProperties' },
            },
          },
        ]
      : []),
  ],
});

/**
 * An untracked dependency applies the contents of an unselected branch.
 * @param isBranchKept - Whether to include the unselected branch in the document.
 * @param dialect - The validator dialect that selects the dependency keyword.
 * @returns Authored schema or the hand-specialised schema.
 */
const dependencyHost = (isBranchKept: boolean, dialect: RouteOracleDialect) => {
  const dependency =
    dialect === '2020-12' ? 'dependentSchemas' : 'dependencies';
  const branch = { properties: { b: { type: 'string', minLength: 5 } } };
  return {
    type: 'object',
    [dependency]: {
      a: { $ref: isBranchKept ? '#/oneOf/1' : '#/definitions/branch' },
    },
    definitions: { branch },
    properties: { c: { type: 'object', $ref: '#/' + dependency + '/a' } },
    oneOf: [
      { properties: { a: { type: 'string' }, b: { type: 'string' } } },
      ...(isBranchKept ? [branch] : []),
    ],
  };
};

/**
 * An untracked additional property follows an anchor through a local reference.
 * @param isBranchKept - Whether to include the unselected branch in the document.
 * @returns Authored schema or the hand-specialised schema.
 */
const additionalAnchorHost = (isBranchKept: boolean) => ({
  type: 'object',
  controls: { discriminator: 'a' },
  $defs: {
    leaf: { $anchor: 'myLeaf', allOf: [{ $ref: '#/$defs/inner' }] },
    inner: { type: 'string', minLength: 5 },
  },
  additionalProperties: { $ref: '#myLeaf' },
  oneOf: [
    {
      properties: {
        a: { type: 'string', const: 'hello' },
        b: { type: 'string' },
      },
    },
    ...(isBranchKept
      ? [{ properties: { a: { const: 'world' }, b: { $ref: '#/$defs/leaf' } } }]
      : []),
  ],
});

/**
 * A recursive anchor and an unselected decoy can report the same restarted location.
 * @param isBranchKept - Whether to include the unselected branch in the document.
 * @param dialect - The validator dialect that selects the dependency keyword.
 * @returns Authored schema or the hand-specialised schema.
 */
const recursiveAnchorHost = (
  isBranchKept: boolean,
  dialect: RouteOracleDialect,
) => ({
  type: 'object',
  controls: { discriminator: 'a' },
  properties: { a: { type: 'string' }, x: { type: 'string' } },
  $defs: {
    leaf: {
      $anchor: 'myLeaf',
      type: 'object',
      properties: {
        x: { type: 'string', minLength: 5 },
        next: { $ref: '#myLeaf' },
      },
    },
    decoy: {
      type: 'object',
      properties: { x: { type: 'string', minLength: 5 } },
    },
  },
  [dialect === '2020-12' ? 'dependentSchemas' : 'dependencies']: {
    a: { $ref: '#myLeaf' },
  },
  oneOf: [
    { properties: { a: { const: 'ok' } } },
    ...(isBranchKept ? [{ $ref: '#/$defs/decoy' }] : []),
  ],
});

/**
 * Two distinct definition names have overlapping URI encodings.
 * @param isBranchKept - Whether to include the unselected branch in the document.
 * @returns Authored schema or the hand-specialised schema.
 */
const encodedHost = (isBranchKept: boolean) => ({
  type: 'object',
  controls: { discriminator: 'tag' },
  definitions: {
    '%61': { type: 'string', minLength: 5 },
    a: { type: 'string', minLength: 5 },
  },
  allOf: [{ properties: { v: { $ref: '#/definitions/%2561' } } }],
  oneOf: [
    { properties: { tag: { type: 'string', const: 'ok' } } },
    ...(isBranchKept
      ? [{ properties: { v: { $ref: '#/definitions/%61' } } }]
      : []),
  ],
});

/**
 * A property beside a $ref applies a definition also reached from the unselected branch.
 * @param isBranchKept - Whether to include the unselected branch in the document.
 * @returns Authored schema or the hand-specialised schema.
 */
const siblingHost = (isBranchKept: boolean) => ({
  type: 'object',
  controls: { discriminator: 'tag' },
  properties: { tag: { type: 'string' }, b: { type: 'string' } },
  definitions: {
    empty: { type: 'object' },
    leaf: { type: 'string', minLength: 5 },
  },
  allOf: [
    {
      $ref: '#/definitions/empty',
      properties: { b: { $ref: '#/definitions/leaf' } },
    },
  ],
  oneOf: [
    { properties: { tag: { const: 'ok' } } },
    ...(isBranchKept
      ? [{ properties: { b: { $ref: '#/allOf/0/properties/b' } } }]
      : []),
  ],
});

it.each(routeOracleValidators)(
  'preserves errors when an independently applied reference is also bound in an unselected branch under $name',
  async (config) => {
    const isAjv6 = config.name.startsWith('ajv6');
    const isAjv7 = config.name.startsWith('ajv7');
    const shapes: readonly ReferenceShape[] = [
      {
        name: 'additional properties reference',
        schema: additionalHost(true, false),
        truth: additionalHost(false, false),
        value: { a: 'hello', b: 'x' },
        issue: B_TOO_SHORT,
      },
      {
        name: 'recursive root reference',
        schema: recursiveHost(true),
        truth: recursiveHost(false),
        value: { tag: 'yes', a: 'hello', b: { a: 'x', tag: 'yes' } },
        issue: isAjv7 ? '/b/a minLength {"limit":5}' : null,
      },
      {
        name: 'reference to a union branch',
        schema: dependencyHost(true, config.dialect),
        truth: dependencyHost(false, config.dialect),
        value: { a: 'ok', b: 'x', c: {} },
        issue: B_TOO_SHORT,
      },
      {
        name: 'additional properties anchor',
        schema: additionalAnchorHost(true),
        truth: additionalAnchorHost(false),
        value: { a: 'hello', b: 'x' },
        issue: isAjv6 ? null : B_TOO_SHORT,
      },
      {
        name: 'recursive anchor and separately compiled decoy',
        schema: recursiveAnchorHost(true, config.dialect),
        truth: recursiveAnchorHost(false, config.dialect),
        value: { a: 'ok', x: 'hi' },
        issue: isAjv6 ? null : '/x minLength {"limit":5}',
      },
      {
        name: 'percent-encoded definition names',
        schema: encodedHost(true),
        truth: encodedHost(false),
        value: { tag: 'ok', v: 'x' },
        issue: '/v minLength {"limit":5}',
        written: [
          JSON.stringify([
            '/v',
            'minLength',
            null,
            config.name.endsWith('-separate')
              ? '#/minLength'
              : '#/definitions/a/minLength',
          ]),
        ],
      },
      {
        name: 'open target that holds its own reference and sibling keyword',
        schema: additionalHost(true, true),
        truth: additionalHost(false, true),
        value: { a: 'hello', b: 'x' },
        issue: B_TOO_SHORT,
      },
      {
        name: 'reference in a sibling property of a reference holder',
        schema: siblingHost(true),
        truth: siblingHost(false),
        value: { tag: 'ok', b: 'x' },
        issue: isAjv6 ? null : B_TOO_SHORT,
      },
    ];

    const siblingBlueprint = createRoutingTree({
      jsonSchema: siblingHost(false),
      defaultValue: { tag: 'ok', b: 'x' },
      validator: config.create(),
    }).runtime.blueprint;
    expect(
      siblingBlueprint.fragments.map((fragment) => fragment.schemaPath),
    ).toContain('#/allOf/0/properties/b');
    for (const shape of shapes) {
      const observing = observeRouting(
        shape.schema,
        shape.value,
        config,
        undefined,
        shape.truth,
      );
      if (shape.issue === null) {
        await expect(observing, shape.name).rejects.toThrow(
          'Whole-schema validation could not be compiled',
        );
        continue;
      }
      const observation = await observing;
      if (shape.written)
        expect(observation.written, shape.name).toEqual(shape.written);
      expect(observation.truth, shape.name).toEqual([shape.issue]);
      expect(observation.shown, shape.name).toContain(shape.issue);
    }
  },
);
