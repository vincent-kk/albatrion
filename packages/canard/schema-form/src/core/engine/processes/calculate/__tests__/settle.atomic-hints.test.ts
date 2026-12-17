import { readRetiredObservation } from '@/schema-form/core/__tests__/fixtures/readRetiredObservation';

import { describe, expect, it } from 'vitest';

import { hasOwnProperty } from '@winglet/common-utils/lib';

import { blueprint } from '@/schema-form/core/engine/processes/compile';
import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/foundations/types/value';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { settleFieldNodeMount as loadFieldNodeAtMount } from '../processes/translate';
import { writeSettlementFixture as writeFieldNode } from '../../../__tests__/fixtures/writeSettlementFixture';

// filid:contract settle-runtime-predicates

const isAtomic = (value: unknown): boolean =>
  value !== null &&
  typeof value === 'object' &&
  (hasOwnProperty(value, '$$typeof') ||
    (Object.keys(value).length === 1 && hasOwnProperty(value, 'current')));
const firstElement = {
  $$typeof: Symbol.for('react.element'),
  props: { first: true },
};
const lastElement = {
  $$typeof: Symbol.for('react.element'),
  props: { last: true },
};
const firstRef = { current: { first: true } };
const lastRef = { current: { last: true } };
const schema = {
  type: 'object',
  properties: {
    enabled: { type: 'boolean' },
    field: {
      type: 'string',
      options: { customPayload: { element: firstElement, ref: firstRef } },
      presentation: { element: firstElement, ref: firstRef },
    },
  },
  if: { properties: { enabled: { const: true } }, required: ['enabled'] },
  then: {
    properties: {
      field: {
        type: 'string',
        options: { customPayload: { element: lastElement, ref: lastRef } },
        presentation: { element: lastElement, ref: lastRef },
      },
    },
  },
};

describe('runtime hint atomicity', () => {
  it('REACT-003 gate-enabled options and presentation retain the last atomic element and ref', () => {
    const { root } = createTestTree(schema, undefined, { isAtomic });
    loadFieldNodeAtMount(
      root,
      { enabled: false, field: 'value' },
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root.__childrenByName__!.enabled,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    const effective = root.__childrenByName__!.field.__schema__.schema;
    if (typeof effective === 'boolean')
      throw new Error('Expected object schema');
    for (const hints of [
      Reflect.get(effective.options!, 'customPayload'),
      effective.presentation,
    ]) {
      expect(hints).toEqual({ element: lastElement, ref: lastRef });
      expect(Reflect.get(hints!, 'element')).toBe(lastElement);
      expect(Reflect.get(hints!, 'ref')).toBe(lastRef);
    }
  });

  it('replaces a hint group with the last selected declaration without an atomic-value predicate', () => {
    const { root } = createTestTree(schema);
    loadFieldNodeAtMount(
      root,
      { enabled: true, field: 'value' },
      WriteOption.Overwrite,
    );
    const effective = root.__childrenByName__!.field.__schema__.schema;
    if (typeof effective === 'boolean')
      throw new Error('Expected object schema');
    for (const hints of [
      Reflect.get(effective.options!, 'customPayload'),
      effective.presentation,
    ])
      expect(hints).toEqual({ element: lastElement, ref: lastRef });
  });

  it('REACT-004 blueprint retains predicate identities and unchanged cache separation', () => {
    const cache = new WeakMap();
    const isTerminal = () => undefined;
    const options = { isAtomic, isTerminal, cache };
    const analysis = blueprint(schema, options);
    expect(analysis.isAtomic).toBe(isAtomic);
    expect(readRetiredObservation(analysis, 'isTerminal')).toBe(isTerminal);
    expect(blueprint(schema, options)).toBe(analysis);
    expect(blueprint(schema, { cache })).not.toBe(analysis);
  });
});
