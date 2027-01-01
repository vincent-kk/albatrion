// The occurrence table stays a table: after the mount and after each of 200 operations of a seeded array-verb stream
// (the verbs, values and schema of processes/calculate/__tests__/engineContract.frame-arrays.test.ts, run on the core's inputs,
// since this fractal does not import `engine`), every column `instantiate` gives an entry per new occurrence has the
// length of `state.kind`. Run: node --import tsx --test <this file> (from the schema-form package directory).
import assert from 'node:assert/strict';
import { test } from 'vitest';

import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import { compileForm } from './fixtures/createEngineState';
import type { State } from '../../../../../structures/state/types/state';
import { JOURNALED_COLUMNS } from '../../../../../structures/state/constants/journaledColumns';
import { OCCURRENCE_COLUMNS, type OccurrenceTable } from '../../../../../structures/state/types/occurrenceTable';
import { createState } from '../createState';
import { clearItems } from '../inputs/clearItems';
import { insertItem } from '../inputs/insertItem';
import { removeItem } from '../inputs/removeItem';
import { write } from '../inputs/write';
import { startNextInput } from './fixtures/startNextInput';

/** The columns compared with `kind`. */
const COMPARED = OCCURRENCE_COLUMNS.filter((column) => column !== 'kind');

/** True only when `OCCURRENCE_COLUMNS` names every member of `OccurrenceTable` (checked by tsc, not at run time). */
const isListComplete: [Exclude<keyof OccurrenceTable, (typeof OCCURRENCE_COLUMNS)[number]>] extends [never] ? true : false = true;

const ARRAY_SCHEMA = {
  type: 'object',
  properties: {
    t: { type: 'number', default: 5 },
    rows: { type: 'array', items: { type: 'object', properties: { a: { type: 'number', default: 1 }, b: { type: 'number', controls: { derived: '(../a ?? 0) + (../../../t ?? 0)' } }, sub: { type: 'array', items: { type: 'number' } } } } },
    tags: { type: 'array', prefixItems: [{ type: 'string' }], items: { type: 'number', default: 0 } },
  },
};
const VALUES: readonly unknown[] = [undefined, 3, { a: 2 }, { a: 4, sub: [1, 2] }, [1], 'x'];

function nextRandom(seed: number): () => number {
  let state = seed;
  return () => ((state = (state * 1103515245 + 12345) % 2147483648) / 2147483648);
}

/** The live occurrences that pass `keep`. */
function listLive(state: State, keep: (id: number) => boolean): number[] {
  return state.kind.flatMap((_, id) => (state.live[id] && keep(id) ? [id] : []));
}

/**
 * One operation of the stream on a live array, as the frame-arrays stream draws it: push, insert, remove, pop, clear,
 * update of an item, else a write to a live field.
 */
function operate(state: State, random: () => number): void {
  startNextInput(state);
  const arrays = listLive(state, (id) => state.kind[id] === ARRAY);
  const array = arrays[Math.floor(random() * arrays.length)];
  const value = VALUES[Math.floor(random() * VALUES.length)];
  const count = state.members[array];
  const index = Math.floor(random() * (count + 1));
  const randomValue = random();
  if (randomValue < 0.2) insertItem(state, array, count, value);
  else if (randomValue < 0.3) insertItem(state, array, index, value);
  else if (randomValue < 0.45 && count > 0) removeItem(state, array, Math.min(index, count - 1));
  else if (randomValue < 0.5 && count > 0) removeItem(state, array, count - 1);
  else if (randomValue < 0.55) clearItems(state, array);
  else if (randomValue < 0.7 && count > 0) write(state, state.items[array]![Math.min(index, count - 1)], value);
  else {
    const fields = listLive(state, (id) => id > 0 && state.kind[id] <= ARRAY);
    write(state, fields[Math.floor(random() * fields.length)], value);
  }
}

function expectTable(state: State, when: string): void {
  // An array has an item for every position of its value and for no other.
  for (const [id, items] of state.items.entries())
    if (items && state.live[id]) assert.equal(items.length, state.members[id], `${when}: items of ${id}`);
  for (const column of COMPARED) assert.equal(state[column].length, state.kind.length, `${when}: column ${column}`);
}

test('the column list names every column of the table, each once, and the form holds each', () => {
  assert.ok(isListComplete);
  assert.equal(new Set(OCCURRENCE_COLUMNS).size, OCCURRENCE_COLUMNS.length);
  assert.equal(COMPARED.length, OCCURRENCE_COLUMNS.length - 1);
  const compiled = compileForm(ARRAY_SCHEMA);
  const state = createState(compiled.graph, undefined, { '@': {} });
  for (const column of OCCURRENCE_COLUMNS) assert.ok(Array.isArray(state[column]), `column ${column}`);
});

test('every journaled column has a bit of its own', () => {
  const bits = Object.values(JOURNALED_COLUMNS);
  assert.equal(bits.reduce((mask, bit) => mask | bit, 0), bits.reduce((sum, bit) => sum + bit, 0));
});

test('every occurrence column instantiate fills has the length of kind', () => {
  const compiled = compileForm(ARRAY_SCHEMA);
  const state = createState(compiled.graph, { rows: [{ a: 1 }, { sub: [1] }], tags: ['x', 1] }, { '@': {} });
  const tags = state.instanceMap[0][compiled.graph.childByKey[0]?.get('tags')?.[0] ?? -1];
  assert.equal(state.kind[tags], ARRAY);
  expectTable(state, 'after the mount');
  const random = nextRandom(1);
  let created = 0;
  for (let step = 0; step < 200; step++) {
    const before = state.kind.length;
    operate(state, random);
    created += state.kind.length - before;
    expectTable(state, `after operation ${step}`);
  }
  assert.ok(created > 0, 'the stream instantiated items');
});
