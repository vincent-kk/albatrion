import { isDeepStrictEqual } from 'node:util';
import { expect, it } from 'vitest';

import {
  compileForm,
  createEngineState,
} from '../processes/settle/operate/utils/__tests__/fixtures/createEngineState';
import { operate } from '../processes/settle/operate/utils/operate';
import { journalWrite } from '../processes/settle/utils/journal/journalWrite';
import type { EngineState } from '../structures/state/types/engineState';
import type { CompiledGraph } from '../structures/graph/types/compiledGraph';
import { captureForm, listFormDifferences } from './fixtures/captureForm';
import {
  keepDefinitions,
  listDefinitionDifferences,
} from './fixtures/keepDefinitions';

const NUMBER = { type: 'number' };
/** A form that keeps something of every kind: a selection, undeclared keys, own records and a row without a field. */
const SCHEMA = {
  type: 'object',
  properties: {
    on: NUMBER,
    o: { type: 'object', properties: { a: NUMBER } },
    rows: { type: 'array' },
  },
  allOf: [
    { controls: { active: '/on === 1' }, properties: { b: NUMBER } },
  ],
};
const VALUE = { on: 1, o: { a: 1, z: { count: 1 } }, rows: [{ heap: [1] }] };
const compile = (schema: object): CompiledGraph =>
  compileForm(schema as Parameters<typeof compileForm>[0]);
const open = (compiled = compile(SCHEMA), value: object = VALUE) => {
  const engineState: EngineState = createEngineState(compiled);
  operate(
    engineState,
    { context: undefined, initialData: undefined },
    { kind: 'load', scope: 'mount', value },
  );
  return engineState;
};
/** The slot whose stored record holds a key. */
const findSlot = ({ state }: EngineState, key: string): number =>
  state!.stored.findIndex((value) => Object.keys(value ?? {}).includes(key));

/** One thing an undone input could leave, with the place that names it. */
const LEFTOVERS: Record<
  string,
  readonly [leave: (engineState: EngineState) => void, place: string]
> = {
  'a table of the graph that nothing freezes': [
    ({ compiled }) => void compiled.graph.depth[0]!++,
    'definition compiled.graph.depth',
  ],
  'another selection for the same decisions': [
    ({ compiled }) => {
      const [{ keys }] = compiled.graph.selections!.values();
      for (const [key, facts] of keys) keys.set(key, { ...facts });
    },
    'definition compiled.graph.selections',
  ],
  'a wrong listing of undeclared keys where none was': [
    (engineState) => {
      const { template, local, stored, extrasSrc, extrasList } =
        engineState.state!;
      const at = findSlot(engineState, 'z');
      extrasSrc[at] = [stored[at], template[at]!.childByKey[local[at]!]!];
      extrasList[at] = null;
    },
    'extrasList',
  ],
  'a mark that every name of a stored record is a key': [
    ({ state }) => void state!.ownRecords.add(state!.loadData as object),
    'ownRecords',
  ],
  'a copy that shows another value than the stored row': [
    ({ state }) => {
      const row = state!.ownRows.find((value) => value !== undefined)!;
      state!.publishedCopies.set(row, { heap: [2] });
    },
    'publishedCopies',
  ],
  'a value inside an object with a key `count`': [
    (engineState) => {
      const at = findSlot(engineState, 'z');
      const { z } = engineState.state!.stored[at] as { z: { count: number } };
      z.count = 2;
    },
    'stored',
  ],
  'a value inside an object with a key `heap`': [
    ({ state }) => {
      const row = state!.ownRows.find((value) => value !== undefined)!;
      (row as { heap: number[] }).heap[0] = 2;
    },
    'ownRows',
  ],
  'an equal copy of the map of an instance': [
    ({ state }) => {
      const row = state!.instanceMap.length - 1;
      state!.instanceMap[row] = state!.instanceMap[row]!.slice();
    },
    'instanceMap',
  ],
  'a journal record from before the operation began': [
    ({ state }) => {
      // A stamp of the last operation would pass the entry over.
      state!.savedAt[1] = -1;
      journalWrite(state!, 'published', 1);
    },
    'state.journalAt',
  ],
  'a changed child place': [
    ({ childLayouts }) => void childLayouts!.set(1, new Set([2])),
    'engineState.childLayouts',
  ],
};

it('names a number in a map of maps that a table of the graph holds', () => {
  const inner = new Map([[1, 2]]);
  // The table is keyed by a graph, as the positions a recursive read can start from are.
  const cells = new Map([[{ count: 3 }, inner]]);
  const compiled = {
    graph: { recursiveReads: new Map([[0, { cells }]]) },
  } as unknown as CompiledGraph;
  keepDefinitions(compiled);
  expect(listDefinitionDifferences(compiled)).toEqual([]);
  inner.set(1, 4);
  expect(listDefinitionDifferences(compiled)).toEqual([
    'compiled.graph.recursiveReads.0.cells.',
  ]);
});

it('takes no fields for a selection plan, whatever their names', () => {
  const properties = { resolve: NUMBER, facts: NUMBER };
  const engineState = open(compile({ type: 'object', properties }), {
    resolve: 1,
    facts: 2,
  });
  const before = captureForm(engineState);
  expect(listFormDifferences(engineState, before, isDeepStrictEqual)).toEqual(
    [],
  );
});

it('lets a plan of the graph gain a selection that another form reaches', () => {
  const engineState = open();
  const before = captureForm(engineState);
  const plans = [...engineState.compiled.graph.selections!.values()];
  const reached = plans.map(({ keys }) => keys.size);
  open(engineState.compiled, { on: 0 });
  expect(plans.map(({ keys }) => keys.size)).not.toEqual(reached);
  expect(listFormDifferences(engineState, before, isDeepStrictEqual)).toEqual(
    [],
  );
});

it('finds nothing in a form nothing touched', () => {
  const engineState = open();
  const before = captureForm(engineState);
  expect(
    listFormDifferences(engineState, before, isDeepStrictEqual),
  ).toStrictEqual([]);
});

it.each(Object.entries(LEFTOVERS))('names %s', (_, [leave, place]) => {
  const engineState = open();
  // A form between inputs can hold no listing at a slot that has undeclared keys: its source came without a reader.
  const { extrasSrc, extrasList } = engineState.state!;
  if (place === 'extrasList') {
    const at = findSlot(engineState, 'z');
    extrasSrc[at] = undefined;
    extrasList[at] = null;
  }
  const before = captureForm(engineState);
  leave(engineState);
  const differences = listFormDifferences(
    engineState,
    before,
    isDeepStrictEqual,
  );
  expect(differences.join('\n')).toContain(place);
});
