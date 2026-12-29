import { expect, it } from 'vitest';

import type { OperationInput } from '../../../../../structures/contract/types/calculator';
import { readRef } from '../../../utils/lifetimes/readRef';
import { compileForm } from './fixtures/createEngineState';
import {
  FORMS,
  LOADS,
  NUMBER,
  createRandom,
  drawInput,
  mount,
  run,
} from './fixtures/drawnInputs';

const write = (key: string, value: unknown): OperationInput => ({
  kind: 'write',
  target: { segments: [key] },
  mode: 'replace',
  origin: 'call',
  value,
});

// A lifetime never gets the number of an ended one, so what is kept by number has to be dropped with it.
it('keeps nothing for the fields that left, however often fields come and go', () => {
  const form = mount(
    compileForm({
      type: 'object',
      properties: {
        on: NUMBER,
        o: {
          type: 'object',
          properties: { a: NUMBER, b: NUMBER },
          controls: { active: '../on === 1' },
        },
        rows: {
          type: 'array',
          items: { type: 'object', properties: { a: NUMBER } },
        },
      },
    }),
    { on: 1, o: { a: 1, b: 2 }, rows: [{ a: 1 }] },
  );
  const countHeld = () => {
    const { idOf, readings, sourcePairs, assembled, staleSources, departed } =
      form;
    return [idOf, readings, sourcePairs, assembled, staleSources]
      .map(({ size }) => size)
      .concat(departed.length);
  };
  const comeAndGo = (times: number) => {
    for (let count = 0; count < times; count++) {
      run(form, write('on', 0));
      run(form, write('rows', []));
      run(form, write('on', 1));
      run(form, write('rows', [{ a: count }, { a: 2 }]));
    }
  };
  comeAndGo(2);
  const held = countHeld();
  comeAndGo(50);
  expect(countHeld()).toEqual(held);
});

/** Rows and fields that a condition hides, which keep their place in the form while they are hidden. */
const HIDING = {
  type: 'object',
  properties: {
    t: NUMBER,
    k: NUMBER,
    rows: {
      type: 'array',
      items: {
        type: 'object',
        controls: { active: '#/t !== 2' },
        properties: {
          a: NUMBER,
          k: { type: 'number', controls: { active: '#/k !== 2' } },
          sub: { type: 'array', items: NUMBER },
        },
      },
    },
  },
};

it.each([...Object.entries(FORMS), ['hidden rows', HIDING] as const])(
  'gives no field of a form with %s the number of one that left',
  (_, schema) => {
    const compiled = compileForm(schema as Parameters<typeof compileForm>[0]);
    for (const [seed, load] of LOADS.entries()) {
      const random = createRandom(seed + 5);
      const form = mount(compiled, load);
      const left = new Set<number>();
      for (let step = 0; step < 300; step++) {
        const input = drawInput(form, random);
        const outcome = run(form, input);
        if (outcome.kind !== 'settled') continue;
        const where = 'step ' + step + ' ' + JSON.stringify(input);
        const { arrivals, reloads, departures } = outcome;
        const back = [...arrivals, ...reloads].filter((ref) => left.has(ref));
        expect(back, where).toEqual([]);
        for (const { ref } of departures) left.add(ref);
        const state = form.state!;
        const held = state.kind
          .map((__, id) => readRef(form, state, id))
          .filter((ref) => ref >= 0);
        expect(new Set(held), where).toEqual(new Set(form.readings.keys()));
      }
    }
  },
);

// A cleared list keeps the ranges of its rows for the next ones, which can be long in coming or never come.
it('keeps no copy of the output of a row that ended, until a row takes its place', () => {
  const form = mount(
    compileForm({
      type: 'object',
      properties: {
        rows: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              o: { type: 'object', properties: { a: NUMBER } },
              l: {
                type: 'array',
                items: { type: ['string', 'null'] },
                options: { omitTrailingEmpty: true },
              },
              copy: { ...NUMBER, controls: { derived: '../o.a' } },
            },
          },
        },
      },
    }),
    { rows: [] },
  );
  const { state } = form;
  const countCopies = () =>
    state!.kind.reduce<number>(
      (count, _, id) =>
        count +
        Number(Boolean(state!.twin[id])) +
        Number(Boolean(state!.solvedTwin[id])) +
        Number(state!.twinEnd[id] !== undefined),
      0,
    );
  const empty = countCopies();
  const rows = Array.from({ length: 20 }, (_, a) => ({ o: { a }, l: ['x', ''] }));
  for (let time = 0; time < 2; time++) {
    run(form, write('rows', rows));
    expect(countCopies()).toBeGreaterThan(empty + 40);
    run(form, write('rows', []));
    expect(countCopies()).toBe(empty);
  }
});

/** Every column with a value, by occurrence, of the places that belong to no row now. */
const listHeld = ({ state }: ReturnType<typeof mount>) => {
  const { kind, parent, live, snapshot, freeRanges } = state!;
  const free = new Set<number>();
  for (const [graph, starts] of freeRanges)
    for (const start of starts)
      for (let id = start; id < start + graph.count; id++) free.add(id);
  expect(free.size).toBeGreaterThan(0);
  const columns = {
    published: state!.published,
    stored: state!.stored,
    solved: state!.solved,
    original: state!.original,
    extrasSrc: state!.extrasSrc,
    extrasList: state!.extrasList,
    unplaced: state!.unplaced,
    items: state!.items,
    ownRows: state!.ownRows,
    twin: state!.twin,
    solvedTwin: state!.solvedTwin,
    twinEnd: state!.twinEnd,
    key: state!.key,
    injectKey: state!.injectKey,
    'snapshot stored': snapshot.stored,
    'snapshot solved': snapshot.solved,
    'snapshot ownRows': snapshot.ownRows,
  };
  const held = new Set<string>();
  for (const [name, column] of Object.entries(columns))
    for (const id of free) if (column[id] !== undefined && column[id] !== null) held.add(name);
  expect([...free].every((id) => id < kind.length && !live[id] && parent[id] >= -1)).toBe(true);
  return [...held];
};

// The place of an ended row waits for the next one, which may never come, and nothing asks what it held any more.
it('lets go of every value an ended row had', () => {
  const form = mount(
    compileForm({
      type: 'object',
      properties: {
        rows: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              a: { ...NUMBER, controls: { inject: () => undefined } },
              l: { type: 'array', items: NUMBER },
              copy: { ...NUMBER, controls: { derived: '../a' } },
            },
          },
        },
      },
    }),
    { rows: Array.from({ length: 20 }, (_, a) => ({ a, l: [a], extra: { a } })) },
  );
  for (const value of [[], [{ a: 1 }], 5, [{ a: 2, l: [1, 2], other: 3 }], undefined]) {
    run(form, write('rows', value));
    expect(listHeld(form)).toEqual([]);
  }
});

it('lets go of what waited in a row that had moved to a place without the field', () => {
  const row = (properties: object) => ({ type: 'object', properties });
  const form = mount(
    compileForm({
      type: 'object',
      properties: {
        rows: {
          type: 'array',
          prefixItems: [row({ a: NUMBER, b: NUMBER })],
          items: row({ a: NUMBER }),
        },
      },
    }),
    { rows: [{ a: 1, b: 2 }] },
  );
  run(form, {
    kind: 'array',
    target: { segments: ['rows'] },
    verb: { kind: 'insert', index: 0, value: { a: 3 } },
  });
  expect(form.state!.unplaced.filter(Boolean)).toHaveLength(1);
  run(form, write('rows', []));
  expect(listHeld(form)).toEqual([]);
});
