import { expect, it } from 'vitest';

import {
  type OpenedForm,
  compile,
  openCapturedForm,
} from '../../../../../__tests__/fixtures/openCapturedForm';
import { listRebuildDifferences } from '../../../../../__tests__/readings/fixtures/rebuiltForm/listRebuildDifferences';
import type { ArrayVerb } from '../../../../../structures/contract/types/calculator';
import { operate } from '../operate';

/**
 * An edit reaches a hidden list by the address of the list. The object around it can hold the value at that name itself,
 * and then the output shows that value, which the edit does not touch.
 */
const number = { type: 'number' };
const list = (items: object) => ({ type: 'array', items });
const record = (properties: object) => ({ type: 'object', properties });

/** Why no field shows at `s` while `kind` is 0. */
const HIDDEN: Record<string, (s: object) => object> = {
  'a condition that is off': (s) => ({
    allOf: [{ controls: { active: './kind === 1' }, properties: { s } }],
  }),
  'a tag that names the other branch': (s) => ({
    controls: { discriminator: 'kind' },
    oneOf: [
      { properties: { kind: { ...number, const: 0 } } },
      { properties: { kind: { ...number, const: 1 }, s } },
    ],
  }),
  'the condition of the field itself': (s) => ({
    properties: { s: { ...s, controls: { active: '../kind === 1' } } },
  }),
};
/** What the field at `s` is, the value there, and the way from it to the list. */
const LISTS: Record<string, [s: object, held: unknown, way: string[]]> = {
  numbers: [list(number), [3, 4], []],
  objects: [list(record({ a: number })), [{ a: 3 }, { a: 4, k: 2 }], []],
  'numbers in an object': [record({ l: list(number) }), { l: [3, 4] }, ['l']],
};
const VERBS: readonly ArrayVerb[] = [
  { kind: 'push', value: 6 },
  { kind: 'insert', index: 0, value: 6 },
  { kind: 'update', index: 0, value: 6 },
  { kind: 'remove', index: 0 },
  { kind: 'pop' },
  { kind: 'clear' },
];

/** The object that holds `s`: the form itself, or its second row. */
const PLACES: Record<
  string,
  [
    base: (string | number)[],
    wrap: (object: object) => object,
    hold: (object: object) => object,
  ]
> = {
  'the form': [[], (object) => object, (object) => object],
  'a row': [
    ['r', 1],
    (object) => record({ r: list(object) }),
    (object) => ({ r: [{ kind: 0 }, object] }),
  ],
};
const cases = Object.keys(HIDDEN).flatMap((reason) =>
  Object.keys(LISTS).flatMap((title) =>
    Object.keys(PLACES).map((place) => [reason, title, place] as const),
  ),
);

/** Write one field by its address. */
const write = (
  form: OpenedForm,
  segments: (string | number)[],
  value: unknown,
  mode: 'replace' | 'merge' = 'replace',
) =>
  operate(
    form,
    { context: undefined, initialData: undefined },
    { kind: 'write', target: { segments }, value, mode, origin: 'call' },
  );
const readOutput = ({ state }: OpenedForm) =>
  structuredClone(state.published[0]);

it.each(cases)(
  'keeps the output while an edit reaches a list hidden by %s: %s in %s',
  (reason, title, place) => {
    const [s, held, way] = LISTS[title]!;
    const [base, wrap, hold] = PLACES[place]!;
    const object = HIDDEN[reason]!(s) as { properties?: object };
    const compiled = compile(
      wrap({
        type: 'object',
        ...object,
        properties: { kind: number, n: number, ...object.properties },
      }),
    );
    for (const given of ['loaded', 'shown', 'merged'])
      for (const verb of VERBS) {
        const form = openCapturedForm(
          compiled,
          hold({ kind: Number(given !== 'loaded'), n: 1, s: held }),
        );
        if (given !== 'loaded') write(form, [...base, 'kind'], 0);
        if (given === 'merged') write(form, base, { s: held }, 'merge');
        write(form, [...base, 'n'], 2);
        const before = readOutput(form);
        for (let time = 0; time < 2; time++) {
          const { kind } = operate(
            form,
            { context: undefined, initialData: undefined },
            {
              kind: 'array',
              target: { segments: [...base, 's', ...way] },
              verb,
            },
          );
          expect(kind).toBe('settled');
          expect(readOutput(form)).toEqual(before);
          expect(listRebuildDifferences(form)).toEqual([]);
        }
        write(form, [...base, 'n'], 3);
        expect(listRebuildDifferences(form)).toEqual([]);
      }
  },
);
