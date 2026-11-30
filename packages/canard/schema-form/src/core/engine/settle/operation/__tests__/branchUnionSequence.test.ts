import { it } from 'vitest';

import type {
  ArrayVerb,
  Settlement,
} from '../../../__tests__/step-reference/types';
import { createRandom } from '../../__tests__/fixtures/createOrderedGateForm';
import { compareBranchUnionBatch } from './fixtures/compareBranchUnionBatch';
import { compareBranchUnionSequence } from './fixtures/compareBranchUnionSequence';

/** A union that can keep named and positional sources at the same address. */
const mixedField = {
  type: ['object', 'array'],
  properties: { a: { type: 'string' } },
  items: { type: 'string' },
} as const;

/** Static type lists and their legal loaded, empty and alternate values. */
const forms = [
  {
    name: 'object and string',
    field: {
      type: ['object', 'string'],
      properties: { a: { type: 'string' } },
    },
    values: [undefined, 'scalar', {}, { a: 'loaded' }],
    empty: {},
    alternatives: ['scalar', ''],
    supplied: (label: string) => ({ a: label }),
  },
  {
    name: 'array and string',
    field: { type: ['array', 'string'], items: { type: 'string' } },
    values: [undefined, 'scalar', [], ['loaded']],
    empty: [],
    alternatives: ['scalar', ''],
    supplied: (label: string) => [label],
  },
  {
    name: 'object and array',
    field: mixedField,
    values: [{ a: 'loaded' }, ['loaded'], [], {}],
    empty: {},
    alternatives: [['alternate'], []],
    supplied: (label: string) => ({ a: label }),
  },
  {
    name: 'object, number and null',
    field: {
      type: ['object', 'number', 'null'],
      properties: { a: { type: 'string' } },
    },
    values: [undefined, 7, null, { a: 'loaded' }],
    empty: {},
    alternatives: [4, null],
    supplied: (label: string) => ({ a: label }),
  },
] as const;

it.each([{ kind: 'remove', index: 0 }, { kind: 'pop' }] as const)(
  'keeps the object reading while $kind edits the retained array extent',
  (edit) => {
    compareBranchUnionSequence(mixedField, [
      { kind: 'load', value: ['retained', 'second'] },
      { path: '', value: { a: 'current' } },
      { ...edit, path: '' },
      { kind: 'reset', path: '' },
    ]);
  },
);

it('restores the loaded object child after clearing its host to an empty array', () => {
  const schema = { type: 'object', properties: { u: mixedField } } as const;
  compareBranchUnionSequence(schema, [
    { kind: 'load', value: { u: { a: 'loaded' } } },
    { kind: 'clear', path: '/u' },
    { path: '/u', value: { a: 'changed' } },
    { kind: 'reset', path: '/u/a' },
    { kind: 'reset', path: '/u' },
  ]);
});

it.each(forms)(
  'matches seeded load, kind switch and reset histories for $name',
  (form) => {
    const schema = { type: 'object', properties: { u: form.field } } as const;
    for (let seed = 0; seed < 64; seed++) {
      const draw = createRandom(seed);
      const initial = form.values[Math.floor(draw() * form.values.length)];
      const alternate =
        form.alternatives[Math.floor(draw() * form.alternatives.length)];
      const label = `supplied-${seed}`;
      const supplied = form.supplied(label);
      const arrayVerbs: ArrayVerb[] = [
        { kind: 'push', path: '/u', value: `push-${seed}` },
        { kind: 'insert', path: '/u', index: 0, value: `insert-${seed}` },
        { kind: 'remove', path: '/u', index: 0 },
        { kind: 'updateItem', path: '/u', index: 0, value: `update-${seed}` },
        { kind: 'clear', path: '/u' },
        { kind: 'pop', path: '/u' },
      ];
      const nextVerb = () => arrayVerbs[Math.floor(draw() * arrayVerbs.length)];
      const hasArray = 'items' in form.field;
      const load = {
        kind: 'load',
        value: initial === undefined ? {} : { u: initial },
      } as const;
      const empty = { path: '/u', value: form.empty };
      const switchKind = { path: '/u', value: alternate };
      const supply = { path: '/u', value: supplied };
      const sequence: Settlement[] = [
        load,
        ...(hasArray ? [nextVerb()] : []),
        // Write the current container empty before switching to another kind.
        // The independent mixed-container witness exercises nonempty retention.
        empty,
        switchKind,
        ...(hasArray ? [nextVerb()] : []),
        { path: '/u', value: draw() < 0.5 ? form.empty : supplied },
        supply,
        { kind: 'reset', path: Array.isArray(supplied) ? '/u/0' : '/u/a' },
        ...(hasArray ? [nextVerb()] : []),
        { kind: 'reset', path: '/u' },
        { kind: 'reset', path: '' },
      ];
      try {
        compareBranchUnionSequence(schema, sequence);
        compareBranchUnionBatch(schema, load, [empty, switchKind, supply]);
      } catch (cause) {
        throw new Error(
          `Seed ${seed} (${form.name}): ${JSON.stringify(sequence, (_, value) => (value === undefined ? '<absent>' : value))}\n${String(cause)}`,
        );
      }
    }
  },
);
