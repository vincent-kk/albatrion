// The keep decision compares every member of every attachment entry a reading publishes: two
// entries that share `rule.declaration` and differ in any other member make the reading unequal,
// and a held reading whose own `injectDeclarations` is non-empty while its entry is absent is
// unequal too. The reading itself is one object on both sides, so only the attachments differ.
import { describe, expect, it } from 'vitest';

import {
  type ReadingAttachments,
  compareFieldReading,
} from '../../settle/solve/utils/view/compareFieldReading';
import type { FieldReading, InjectAttachment } from '../../settle/types/solvedState';

/** Coordinates shared by the reading and its entries. */
const context = { dataPath: '/a', schemaPath: '#/properties/a', jsonSchema: { type: 'string' } };

/** A handler an entry can carry. */
const handler = () => ({});

/** One inject entry of instance 1 for declaration `#/properties/a/injectTo`. */
const inject: InjectAttachment = {
  rule: { instance: 1, declaration: '#/properties/a/injectTo', schemaPath: '#/properties/a/injectTo' },
  order: [0, 1],
  preorder: 3,
  arrayPositions: [],
  handler,
  context,
};

/** The reset declaration an entry reports. */
const reportingDeclaration = { id: 3, order: [0, 1] };

/** One reset entry of instance 1 for declaration `#/properties/a/resetInteraction`. */
const reset: NonNullable<ReadingAttachments['resets']>[number] = {
  rule: { instance: 1, declaration: '#/properties/a/resetInteraction', schemaPath: '#/properties/a/resetInteraction' },
  predicate: true,
  reportingDeclaration,
  context: { ...context, schemaPath: '#/properties/a/resetInteraction' },
};

/**
 * A reading of instance 1 whose getter lists the given inject declarations.
 * @param declarations - What `injectDeclarations` reads
 * @returns A complete reading
 */
const readingWith = (declarations: readonly string[]): FieldReading => ({
  instance: 1,
  template: 0,
  strategy: 'terminal',
  path: ['a'],
  rank: [0],
  types: ['string'],
  value: 'x',
  output: 'x',
  flags: { visible: true, readOnly: false, disabled: false },
  get injectDeclarations() {
    return [...declarations];
  },
  departure: {
    hasOwnSetting: false,
    declaration: '#/properties/a',
    reportingDeclaration: { id: 3, order: [0] },
  },
  context,
});

/** One reading object, held and built, attached to `inject`. */
const attached = readingWith([inject.rule.declaration]);

describe('inject entries sharing rule.declaration', () => {
  const variants: Readonly<Record<string, InjectAttachment>> = {
    'rule.instance': { ...inject, rule: { ...inject.rule, instance: 2 } },
    'rule.schemaPath': { ...inject, rule: { ...inject.rule, schemaPath: '#/other' } },
    order: { ...inject, order: [0, 2] },
    preorder: { ...inject, preorder: 4 },
    arrayPositions: { ...inject, arrayPositions: [0] },
    handler: { ...inject, handler: () => ({}) },
    'context.dataPath': { ...inject, context: { ...context, dataPath: '/b' } },
    'context.schemaPath': { ...inject, context: { ...context, schemaPath: '#/other' } },
    'context.jsonSchema': { ...inject, context: { ...context, jsonSchema: { type: 'string' } } },
  };
  for (const [member, built] of Object.entries(variants))
    it(`are unequal when ${member} differs`, () => {
      expect(compareFieldReading(attached, attached, {
        held: { injects: [inject] },
        built: { injects: [built] },
      })).toEqual(['injectDeclarations']);
    });

  it('are equal when every member is equal, each by its rule', () => {
    const copy: InjectAttachment = {
      ...inject,
      rule: { ...inject.rule },
      order: [...inject.order],
      arrayPositions: [...inject.arrayPositions],
      context: { ...context },
    };
    expect(compareFieldReading(attached, attached, {
      held: { injects: [inject] },
      built: { injects: [copy] },
    })).toEqual([]);
  });
});

describe('reset entries sharing rule.declaration', () => {
  type Reset = NonNullable<ReadingAttachments['resets']>[number];
  const variants: Readonly<Record<string, Reset>> = {
    'rule.instance': { ...reset, rule: { ...reset.rule, instance: 2 } },
    'rule.schemaPath': { ...reset, rule: { ...reset.rule, schemaPath: '#/other' } },
    predicate: { ...reset, predicate: false },
    reportingDeclaration: { ...reset, reportingDeclaration: { ...reportingDeclaration } },
    'context.dataPath': { ...reset, context: { ...reset.context, dataPath: '/b' } },
    'context.schemaPath': { ...reset, context: { ...reset.context, schemaPath: '#/other' } },
    'context.jsonSchema': { ...reset, context: { ...reset.context, jsonSchema: { type: 'string' } } },
    host: { ...reset, host: '/a' },
  };
  const unattached = readingWith([]);
  for (const [member, built] of Object.entries(variants))
    it(`are unequal when ${member} differs`, () => {
      expect(compareFieldReading(unattached, unattached, {
        held: { resets: [reset] },
        built: { resets: [built] },
      })).toEqual(['injectDeclarations']);
    });

  it('are equal when every member is equal, each by its rule', () => {
    const copy: Reset = { ...reset, rule: { ...reset.rule }, context: { ...reset.context } };
    expect(compareFieldReading(unattached, unattached, {
      held: { resets: [reset] },
      built: { resets: [copy] },
    })).toEqual([]);
  });
});

describe('a held reading without its entry', () => {
  it('is unequal when its own injectDeclarations is non-empty', () => {
    const built = readingWith([]);
    expect(compareFieldReading(attached, built, { held: undefined, built: undefined }))
      .toEqual(['injectDeclarations']);
  });

  it('is equal when it has no inject declarations and neither side has entries', () => {
    const held = readingWith([]);
    expect(compareFieldReading(held, held, { held: undefined, built: undefined })).toEqual([]);
  });
});
