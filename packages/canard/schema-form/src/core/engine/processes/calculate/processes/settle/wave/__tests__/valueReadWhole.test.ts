import { expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { SetValueOption } from '@/schema-form/core/surface';

import type { State } from '../../../../structures/state/types/state';
import { compileForm } from '../../operate/utils/__tests__/fixtures/createEngineState';
import {
  mount,
  run,
} from '../../operate/utils/__tests__/fixtures/drawnInputs';

const DATE = new Date(0);

/** Tell whether the field below the object that holds a Date is live. */
function showsChild(state: State): boolean | undefined {
  const at = state.template.findIndex(
    (graph, id) => graph.pointer[state.local[id]!] === '/date/child',
  );
  return state.live[at];
}

it.each([
  ['no condition', {}],
  ['a condition on another field', { controls: { active: '../on === 1' } }],
])(
  'shows the fields of an object that holds a Date in a form with %s',
  (_, other) => {
    const engine = mount(
      compileForm({
        type: 'object',
        properties: {
          on: { type: 'number' },
          other: { type: 'number', ...other },
          date: { type: 'object', properties: { child: { type: 'number' } } },
        },
      }),
      { on: 1, date: DATE },
    );
    expect(showsChild(engine.state!)).toBe(true);
    run(engine, {
      kind: 'write',
      origin: 'call',
      mode: 'replace',
      target: { segments: ['on'] },
      value: 2,
    });
    expect(showsChild(engine.state!)).toBe(true);
  },
);

it('asks no formula and no handler again for a Date that an input writes once more', () => {
  const note = vi.fn(() => 1);
  const inject = vi.fn(() => undefined);
  const number = { type: 'number' };
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        date: { type: 'object', controls: { inject } },
        beside: number,
        noted: { ...number, controls: { derived: '@.note(/date)' } },
      },
    },
    defaultValue: { date: DATE, beside: 1 },
    context: { note },
  } as unknown as Parameters<typeof nodeFromJSONSchema>[0]);
  note.mockClear();
  inject.mockClear();
  root.setValue({ date: DATE, beside: 2 }, SetValueOption.Merge);
  expect(root.outputValue).toEqual({ date: DATE, beside: 2, noted: 1 });
  expect(note).not.toHaveBeenCalled();
  expect(inject).not.toHaveBeenCalled();
  root.setValue({ date: new Date(1) }, SetValueOption.Merge);
  expect(note).toHaveBeenCalledTimes(1);
  expect(inject).toHaveBeenCalledTimes(1);
});

/** Neither value keeps a copy the engine could compare, and one is no key of the output while the other is. */
it('lets a condition see that a list which was null shows nothing once its type is a list alone', () => {
  const number = { type: 'number' };
  const list = { type: ['array', 'null'], items: number };
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        m: number,
        list,
        y: { ...number, default: 5, controls: { active: '/list === undefined' } },
      },
      allOf: [
        {
          controls: { active: './m === 0' },
          properties: { list: { type: 'array' } },
        },
      ],
    },
    defaultValue: { m: 0, list: null },
  } as unknown as Parameters<typeof nodeFromJSONSchema>[0]);
  expect(root.outputValue).toEqual({ m: 0, y: 5 });
});
