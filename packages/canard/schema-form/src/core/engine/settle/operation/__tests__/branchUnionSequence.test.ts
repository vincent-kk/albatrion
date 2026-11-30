import { it } from 'vitest';

import type {
  ArrayVerb,
  Settlement,
} from '../../../__tests__/step-reference/types';
import { createRandom } from '../../__tests__/fixtures/createOrderedGateForm';
import { compareBranchUnionSequence } from './fixtures/compareBranchUnionSequence';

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
    field: {
      type: ['object', 'array'],
      properties: { a: { type: 'string' } },
      items: { type: 'string' },
    },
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
        { kind: 'remove', path: '/u', index: 0 },
        { kind: 'updateItem', path: '/u', index: 0, value: `update-${seed}` },
        { kind: 'clear', path: '/u' },
      ];
      const nextVerb = () => arrayVerbs[Math.floor(draw() * arrayVerbs.length)];
      const sequence: Settlement[] = [
        { kind: 'load', value: initial === undefined ? {} : { u: initial } },
        // Write the current container empty before switching to another kind.
        // The independent mixed-container witness exercises nonempty retention.
        { path: '/u', value: form.empty },
        { path: '/u', value: alternate },
        ...(Array.isArray(alternate) ? [nextVerb()] : []),
        { path: '/u', value: draw() < 0.5 ? form.empty : supplied },
        { path: '/u', value: supplied },
        ...(Array.isArray(supplied) ? [nextVerb()] : []),
        { kind: 'reset', path: '' },
      ];
      try {
        compareBranchUnionSequence(schema, sequence);
      } catch (cause) {
        throw new Error(
          `Seed ${seed} (${form.name}): ${JSON.stringify(sequence, (_, value) => (value === undefined ? '<absent>' : value))}\n${String(cause)}`,
        );
      }
    }
  },
);
