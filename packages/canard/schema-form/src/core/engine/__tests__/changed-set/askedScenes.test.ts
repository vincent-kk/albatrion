// Design design-s3-kept-and-close-2.md section 6, runs 4 to 6, BEFORE it is built: the extra scenes
// X7, X8, X9 and X5, X6 with the premise each asserts (layouts, a re-recorded row, a gate flipped
// inside one layout's sweep, a reserved slot), the product and the asked close against the frozen
// full walk in every Solve; the object route index per Solve (run 5); X11 and X3 against a fresh
// load of the same data (run 6). The row directory is observed by wrapping CheckpointRows.prototype
// members; each wrap calls the original and returns its result unchanged.
import { describe, expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '../../../../__tests__/fixtures/nodeFromJSONSchema';
import * as objectRoutes from '../../settle/solve/utils/projection/assembleFieldProjection/objectRoutes';
import { CheckpointRows } from '../../settle/solve/utils/projection/candidate/rows/CheckpointRows';
import type { ProjectedField } from '../../settle/solve/types/projectedField';
import { ASKED_PINS } from './fixtures/claims/askedPins';
import { createPresenceScenes } from './fixtures/claims/createPresenceScenes';
import { type AskedSolve, createAskedListeners } from './fixtures/claims/observeAskedClose';
import { mountForm } from './fixtures/corpus/mountForm';
import type { CorpusScene } from './fixtures/corpus/types';
import { writeAt } from './fixtures/corpus/writeAt';
import type { ViewCall } from './fixtures/fullWalk/fullWalkProbe';
import { observeFullWalk } from './fixtures/fullWalk/observeFullWalk';
import { dumpObserved } from './fixtures/fullWalk/observeSceneFacts';
import { readPointer } from './fixtures/journal/observeJournal';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/fullWalk/installFullWalkProbe'));

/** What the row directory did in the running Solve, layout by layout. */
interface LayoutRecord {
  /** Lifetimes (or `slot <s>` without one) of rows re-recorded over a predecessor row. */
  reRecorded: string[];
  /** Slots reserved without a predecessor address. */
  reservedNew: string[];
  /** Gate writes, `<key>=<value>`, in order. */
  gates: string[];
}

let layouts: LayoutRecord[] = [];
const openLayout = () => {
  const layout: LayoutRecord = { reRecorded: [], reservedNew: [], gates: [] };
  layouts.push(layout);
  return layout;
};
let current: LayoutRecord | undefined;
const record = CheckpointRows.prototype.record;
CheckpointRows.prototype.record = function (...args: Parameters<typeof record>) {
  const address = record.apply(this, args);
  const predecessor: { rows: { read(address: number): unknown } } | undefined =
    Reflect.get(this, '__previous__');
  const before = predecessor?.rows.read(address);
  const after = this.readRow(address);
  if (before !== undefined && after !== undefined && before !== after) {
    const instance = after.source?.instance;
    (current ??= openLayout()).reRecorded.push(
      instance === undefined ? `slot ${after.source?.slot}` : `#${instance}`,
    );
  }
  return address;
};
const reserve = CheckpointRows.prototype.reserve;
CheckpointRows.prototype.reserve = function (slot: string) {
  const reserved = reserve.call(this, slot);
  if (reserved.predecessor === undefined) (current ??= openLayout()).reservedNew.push(slot);
  return reserved;
};
const writeDecision = CheckpointRows.prototype.writeDecision;
CheckpointRows.prototype.writeDecision = function (address, key, cell) {
  (current ??= openLayout()).gates.push(`${key}=${String(cell?.value)}`);
  return writeDecision.call(this, address, key, cell);
};
const finishCoordinates = CheckpointRows.prototype.finishCoordinates;
CheckpointRows.prototype.finishCoordinates = function (publishesReadings = true) {
  current ??= openLayout();
  current = undefined;
  return finishCoordinates.call(this, publishesReadings);
};

/** One Solve of an extra scene. */
interface SceneSolve {
  label: string;
  layouts: number;
  reRecorded: string[][];
  reservedNew: string[][];
  gates: string[][];
  asked?: Pick<AskedSolve, 'departedBy' | 'departures' | 'differences' | 'kept' | 'lemma' | 'unreached' | 'lookups'>;
  /** Pointers of the frozen walk's departed lifetimes, and journal.departed after both walks. */
  departedPointers: string[];
  journalDeparted: string[];
  journalDepartedSizes: string;
}

/** Run a scene with W, recording the directory's layouts and runs 1 to 3 in every Solve. */
async function observeScene(scene: CorpusScene): Promise<{ w: string[]; solves: SceneSolve[] }> {
  const solves: SceneSolve[] = [];
  const held: { asked?: AskedSolve } = {};
  const listeners = createAskedListeners((solve) => {
    held.asked = solve;
  });
  const takeAsked = (): AskedSolve | undefined => {
    const { asked } = held;
    held.asked = undefined;
    return asked;
  };
  layouts = [];
  current = undefined;
  const { differences } = await observeFullWalk(scene, {
    onViewStart: listeners.onViewStart,
    inspect: (call, label) => {
      listeners.inspect(call);
      const asked = takeAsked();
      const previous = call.input.canonicalBindings?.previous;
      const departedPointers = previous
        ? [...previous.fields.values()]
            .filter((reading) => !call.frozen!.view.fields.has(reading.instance))
            .map((reading) => `#${reading.instance} ${readPointer(reading)}`)
        : [];
      solves.push({
        label,
        layouts: layouts.length,
        reRecorded: layouts.map((layout) => layout.reRecorded),
        reservedNew: layouts.map((layout) => layout.reservedNew),
        gates: layouts.map((layout) => layout.gates),
        ...(asked && {
          asked: {
            departedBy: asked.departedBy,
            departures: asked.departures,
            differences: asked.differences,
            kept: asked.kept,
            lemma: asked.lemma,
            unreached: asked.unreached,
            lookups: asked.lookups,
          },
        }),
        departedPointers,
        journalDeparted: [...(call.journal?.departed ?? [])],
        journalDepartedSizes: `product end ${call.journalAtProductEnd?.departed} frozen end ${call.journalAtFrozenEnd?.departed}`,
      });
      layouts = [];
      current = undefined;
    },
  });
  return { w: differences, solves };
}

const presence = createPresenceScenes();
const scenes: Readonly<Record<string, CorpusScene>> = {
  X7: {
    name: 'X7 a subtree reset of /a beside an untouched sibling /x',
    mount: () =>
      mountForm(
        {
          type: 'object',
          properties: {
            a: { type: 'object', properties: { k: { type: 'string' } } },
            x: { type: 'number' },
          },
        },
        { a: { k: 'a' }, x: 0 },
      ),
    steps: [
      writeAt('/a/k', 'b'),
      ['/a resetSubtree()', (root) => root.find('/a')!.resetSubtree!()],
      writeAt('/x', 1),
    ],
  },
  X8: {
    name: 'X8 a union /u switched array to string to array in one operation',
    mount: () =>
      mountForm(
        {
          type: 'object',
          properties: {
            u: { type: ['string', 'array'], items: { type: 'string' } },
            x: { type: 'number' },
          },
        },
        { u: ['a', 'b'], x: 0 },
      ),
    steps: [
      [
        '/u <- "s" then /u <- ["c"] in one batch',
        (root) =>
          root.batch!(() => {
            root.find('/u')!.setValue('s');
            root.find('/u')!.setValue(['c']);
          }),
      ],
      writeAt('/x', 1),
    ],
  },
  X9: {
    name: 'X9 S4b: one derived list grows through discovery while another shrinks, in one Solve',
    mount: () =>
      mountForm(
        {
          type: 'object',
          properties: {
            n: { type: 'number' },
            grows: {
              type: 'array',
              items: { type: 'number' },
              controls: { derived: '../n > 1 ? [1, 2, 3] : [1]' },
            },
            shrinks: {
              type: 'array',
              items: { type: 'number' },
              controls: { derived: '../n > 1 ? [1] : [1, 2, 3]' },
            },
          },
        },
        { n: 0 },
      ),
    steps: [writeAt('/n', 2), writeAt('/n', 0)],
  },
  X5: presence.X5,
  X6d3: presence.X6d3,
  X6d4: presence.X6d4,
  X6failed: presence.X6failed,
};

/** Each scene's premise, read from its Solves; the title states whether it was reached. */
const premises: Readonly<Record<string, readonly [title: string, read: (solves: readonly SceneSolve[]) => unknown, expected: unknown]>> = {
  X7: ['every Solve has one layout', (solves) => solves.every(({ layouts: count }) => count === 1), true],
  X8: ['the batch runs two Solves of one layout each', (solves) => solves.filter(({ label }) => label.startsWith('1 ')).map(({ layouts: count }) => count), [1, 1]],
  X9: [
    'two layouts, and layout 1 re-records a row whose lifetime departs; records a defect of the present engine: journal.departed misses those departures',
    (solves) => solves.filter(({ layouts: count }) => count === 2).map((solve) => ({
      label: solve.label,
      reRecordedThenDeparted: solve.reRecorded[0].filter((lifetime) =>
        solve.departedPointers.some((line) => line.startsWith(`${lifetime} `))),
      missingFromJournal: solve.departedPointers.filter((line) =>
        !solve.journalDeparted.includes(line.slice(line.indexOf(' ') + 1))),
    })).filter(({ reRecordedThenDeparted }) => reRecordedThenDeparted.length > 0),
    [
      { label: '1 /n <- 2 solve 1', reRecordedThenDeparted: ['#6', '#7'], missingFromJournal: ['#6 /shrinks/1', '#7 /shrinks/2'] },
      { label: '2 /n <- 0 solve 1', reRecordedThenDeparted: ['#8', '#9'], missingFromJournal: ['#8 /grows/1', '#9 /grows/2'] },
    ],
  ],
  X5: [
    'NOT REACHED: the gate of /g is written once per Solve and never flips inside one layout',
    (solves) => solves.some(({ gates }) => gates.some((writes) => {
      const values = new Set(writes.filter((write) => write.includes('"/g"')).map((write) => write.slice(write.lastIndexOf('=') + 1)));
      return values.has('true') && values.has('false');
    })),
    false,
  ],
  X6d3: ['several layouts with a slot reserved new in a later layout', (solves) => solves.some(({ layouts: count, reservedNew }) => count > 1 && reservedNew.slice(1).some((slots) => slots.length > 0)), true],
  X6d4: ['several layouts with a slot reserved new in a later layout', (solves) => solves.some(({ layouts: count, reservedNew }) => count > 1 && reservedNew.slice(1).some((slots) => slots.length > 0)), true],
  X6failed: ['several layouts with a slot reserved new in a later layout', (solves) => solves.some(({ layouts: count, reservedNew }) => count > 1 && reservedNew.slice(1).some((slots) => slots.length > 0)), true],
};

describe('run 4: the extra scenes with their premises, product and asked close against the frozen walk', () => {
  it.each(Object.keys(scenes).map((key) => [key, premises[key][0]]))('%s: %s', async (key) => {
    const observed = await observeScene(scenes[key]);
    dumpObserved(`scene ${key}`, observed);
    const [, read, expected] = premises[key];
    expect(read(observed.solves)).toEqual(expected);
    expect(observed).toEqual(ASKED_PINS.scenes[key]);
  });
});

describe('run 5: object route indexes per operation', () => {
  const countRoutes = (schema: object, value: unknown, steps: readonly [string, (root: ReturnType<typeof nodeFromJSONSchema>) => void][]) => {
    const index = vi.spyOn(objectRoutes, 'indexObjectRoutes');
    try {
      const root = nodeFromJSONSchema({ jsonSchema: schema, defaultValue: value });
      const counts: string[] = [`load ${index.mock.calls.length}`];
      for (const [label, run] of steps) {
        index.mockClear();
        run(root);
        counts.push(`${label} ${index.mock.calls.length}`);
      }
      return counts;
    } finally {
      index.mockRestore();
    }
  };
  it('a leaf write under a freshly assembled object with one named child', () => {
    const schema = {
      type: 'object',
      properties: { o: { type: 'object', properties: { a: { type: 'number' } } }, x: { type: 'number' } },
    };
    const observed = countRoutes(schema, { x: 0 }, [
      ['/o <- { a: 1 } and /o/a <- 2 in one batch', (root) =>
        root.batch!(() => {
          root.find('/o')!.setValue({ a: 1 });
          root.find('/o/a')!.setValue(2);
        })],
      ['/o/a <- 3', (root) => root.find('/o/a')!.setValue(3)],
      ['/o <- { a: 4 }', (root) => root.find('/o')!.setValue({ a: 4 })],
    ]);
    dumpObserved('routes', observed);
    expect(observed).toEqual(ASKED_PINS.routes);
  });
});

/** The children of the occurrence at a pointer in a Solve's projected tree: pointer, slot and liveness. */
function readChildrenAt(call: ViewCall, pointer: string): string {
  const stack: ProjectedField[] = [call.solution.root];
  const found: string[] = [];
  while (stack.length > 0) {
    const field = stack.pop()!;
    if (field.pointer === pointer)
      found.push(
        `live ${field.isLive} [${field.children.map((child) => `${child.pointer} ${child.source.slot} live ${child.isLive}`).join(', ')}]`,
      );
    stack.push(...field.children);
  }
  const readings = [...call.product!.view.fields.values()]
    .map(readPointer)
    .filter((at) => at === pointer || at.startsWith(`${pointer}/`))
    .sort();
  return `${found.join(' | ')}; readings ${readings.join(' ')}`;
}

describe('run 6: the published children against a fresh load of the same data', () => {
  const closingBranch = {
    type: 'object',
    properties: {
      on: { type: 'boolean' },
      x: { type: 'number' },
      c: {
        type: 'object',
        properties: { k: { type: 'string' } },
        allOf: [{ controls: { active: '../on' }, options: { terminal: true } }],
      },
    },
  } as const;
  const conditionalBox = {
    type: 'object',
    properties: {
      u: { type: 'number' },
      box: {
        type: 'object',
        properties: { on: { type: 'boolean' } },
        allOf: [
          {
            if: { properties: { on: { const: true } }, required: ['on'] },
            then: { properties: { extra: { type: 'string' } } },
          },
        ],
      },
    },
  } as const;
  const cases = {
    X11: { schema: conditionalBox, value: { box: { on: false } }, pointer: '/box', steps: [writeAt('/box/on', true), writeAt('/u', 1)] },
    X3: { schema: closingBranch, value: { on: false, x: 0, c: { k: 'a' } }, pointer: '/c', steps: [writeAt('/on', true), writeAt('/x', 1), writeAt('/x', 2), writeAt('/on', false)] },
  } as const;
  it.each(Object.keys(cases) as (keyof typeof cases)[])('%s', async (key) => {
    const { schema, value, pointer, steps } = cases[key];
    const lines: string[] = [];
    const values: unknown[] = [];
    const { differences } = await observeFullWalk(
      { name: key, mount: () => mountForm(schema, value), steps },
      {
        inspect: (call, label) => lines.push(`${label}: ${readChildrenAt(call, pointer)}`),
        afterStep: (root) => values.push(structuredClone(root.value)),
      },
    );
    const fresh: string[] = [];
    for (const data of values) {
      const loaded: string[] = [];
      await observeFullWalk(
        { name: `${key} fresh`, mount: () => mountForm(schema, data), steps: [] },
        { inspect: (call, label) => loaded.push(`${label}: ${readChildrenAt(call, pointer)}`) },
      );
      fresh.push(`${JSON.stringify(data)} -> ${loaded.at(-1)}`);
    }
    const observed = { w: differences, solves: lines, fresh };
    dumpObserved(`fresh ${key}`, observed);
    expect(observed).toEqual(ASKED_PINS.fresh[key]);
  });
});
