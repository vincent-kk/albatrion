import { RankedIndexHeap } from '@winglet/common-utils/lib';

import { createInputRecord } from '../../processes/settle/operate/utils/createInputRecord';
import { SNAPSHOT_COLUMNS } from '../../structures/state/constants/snapshotColumns';
import type { EngineState } from '../../structures/state/types/engineState';
import type { InputRecord } from '../../structures/state/types/inputRecord';
import { OCCURRENCE_COLUMNS } from '../../structures/state/types/occurrenceTable';
import type { SettlementWork } from '../../structures/state/types/settlementWork';
import type { State } from '../../structures/state/types/state';
import {
  type FormNotes,
  captureNotes,
  listNoteDifferences,
} from './captureNotes';
import { copyEntry } from './copyEntry';
import {
  keepDefinitions,
  listDefinitionDifferences,
} from './keepDefinitions';

type Column = (typeof OCCURRENCE_COLUMNS)[number];
/** The occurrence whose entry is compared, and the form it belongs to. */
type StampRule = (state: State, value: unknown, before: FormCapture) => boolean;

/** The stamp names the undone operation, which is over: no later operation has its number. */
const isEndedOperation: StampRule = (state, value, before) =>
  Number(value) > before.counters.operation && Number(value) <= state.operation;
/** The stamp names a revision of the undone operation. */
const isEndedRevision: StampRule = (state, value, before) =>
  Number(value) > before.counters.revision && Number(value) <= state.revision;
/** The stamp names an observation of the undone operation. */
const isEndedObservation: StampRule = (state, value, before) =>
  Number(value) > before.counters.observation &&
  Number(value) <= state.observation;

/** Columns the journal leaves alone, with what an undone operation may leave in them. */
const STAMPS: Partial<Record<Column, StampRule>> = {
  listedAt: isEndedOperation,
  baseFlipAt: (state, value, before) =>
    isEndedOperation(state, value, before) && Number(value) < state.baselineOp,
  itemsAt: isEndedOperation,
  queuedAt: (state, value, before) =>
    isEndedRevision(state, value, before) ||
    isEndedObservation(state, value, before),
  savedAt: isEndedOperation,
  containersAt: (state, value, before) =>
    Number(value) > before.counters.containerRevision &&
    Number(value) <= state.containerRevision,
  // Bits count only for the operation `savedAt` names.
  savedColumns: () => true,
  builtAt: isEndedOperation,
  // Without a twin the next commit builds the container in full.
  twin: (_, value) => value === null,
};
/** Columns that hold compiled objects and functions, compared by identity. */
const COMPILED: readonly Column[] = [
  'template',
  'selectionAt',
  'placeChild',
  'installValue',
  'readAccepted',
  'formulaAt',
];
/** Form-level members that are compared another way. The record of an input is not among them: it is empty between inputs. */
const COMPARED_APART: readonly (keyof State)[] = [
  // With the state itself (`listSnapshotDifferences`), which `decisions` is a column of.
  'snapshot',
  'decisions',
  // By the object they tell of (`captureNotes`); neither can be listed.
  'ownRecords',
  'publishedCopies',
];
/** Counters that never go back, with the least an undone operation leaves. */
const COUNTERS = [
  'operation',
  'revision',
  'observation',
  'containerRevision',
  'baselineOp',
] as const;

/**
 * Copy the record of an input, its ordered queue included. An empty set reads as undefined.
 * @param state - The form.
 * @returns The members of the record.
 */
export function copyRecord(state: State): Record<string, unknown> {
  const names = Object.keys(createInputRecord(state)) as (keyof InputRecord)[];
  return Object.fromEntries(
    names.map((name) => [
      name,
      name === 'work' ? copyWork(state) : copyEntry(state[name]),
    ]),
  );
}
/**
 * Copy the record a form has between two inputs.
 * @param state - The form; read only.
 * @returns What `copyRecord` gives for it.
 */
export const copyEmptyRecord = (state: State): Record<string, unknown> =>
  copyRecord({ ...state, ...createInputRecord(state) });
/** Copy what a settlement left to do. */
const copyWork = ({ work }: State): unknown => ({
  ...(copyEntry(work) as object),
  heap: listWaitingConditions(work),
});
/**
 * List the conditions and selections that wait to be decided.
 * @param work - The work of a settlement; read only.
 * @returns Their occurrences in heap order, ended ones included.
 * @throws Error when the queue is another structure, which a check would take for an empty one.
 */
export function listWaitingConditions({ heap }: SettlementWork): number[] {
  if (heap instanceof RankedIndexHeap) return heap.toArray();
  throw new Error('no ranked heap');
}

const keep = (value: unknown): unknown => value;

/** Copy a list or a collection of values that are never changed in place. */
const copyList = (value: unknown): unknown =>
  Array.isArray(value)
    ? value.slice()
    : value instanceof Map
      ? new Map(value)
      : value instanceof Set
        ? new Set(value)
        : value;

/** The occurrences of the lifetimes that go on; those the last operation ended are dropped as the next one begins. */
function listHeldIds({ idOf, departed }: EngineState): Map<number, number> {
  return new Map([...idOf].filter(([ref]) => !departed.includes(ref)));
}

/** Occurrences of retired ranges: a later instance resets every column, and the generation only has to keep growing. */
export function listFree({ freeRanges, template }: State): readonly number[] {
  const regions = new Set(
    template.flatMap(({ propertyRegions }) => [
      ...(propertyRegions?.values() ?? []),
    ]),
  );
  return [...freeRanges].flatMap(([graph, bases]) => {
    // The root of a recursive region is the property that opened it, which stays with its parent.
    const length = regions.has(graph) ? graph.count - 1 : graph.count;
    return bases.flatMap((base) =>
      Array.from({ length }, (_, index) => base + index),
    );
  });
}

/** What a form held, copied so that a later write cannot change it. */
export interface FormCapture {
  readonly columns: ReadonlyMap<Column, readonly unknown[]>;
  /**
   * The stored, solved and published values by identity: an undone input gives the same objects back. The instance maps
   * as well: `retireItem` tells a recursive region from the row around it by the map alone, which an equal copy would hide.
   * A free range is not compared. An undone input that took one leaves its map there, and no input reads it: the row that
   * takes the range next brings a map of its own.
   */
  readonly identities: ReadonlyMap<Column, readonly unknown[]>;
  readonly members: ReadonlyMap<string, unknown>;
  readonly counters: Readonly<Record<(typeof COUNTERS)[number], number>>;
  readonly engine: ReadonlyMap<string, unknown>;
  readonly notes: FormNotes;
  readonly free: ReadonlySet<number>;
}

/**
 * Copy everything a form keeps between inputs.
 * @param engineState - A mounted form between two operations.
 * @returns The copy `listFormDifferences` compares with.
 */
export function captureForm(engineState: EngineState): FormCapture {
  keepDefinitions(engineState.compiled);
  const state = engineState.state!;
  const others = (Object.keys(state) as (keyof State)[]).filter(
    (name) =>
      !(OCCURRENCE_COLUMNS as readonly string[]).includes(name) &&
      !COMPARED_APART.includes(name) &&
      !(COUNTERS as readonly string[]).includes(name),
  );
  return {
    columns: new Map(
      OCCURRENCE_COLUMNS.map((name) => [
        name,
        (state[name] as unknown[]).map(COMPILED.includes(name) ? keep : copyEntry),
      ]),
    ),
    identities: new Map(
      (['stored', 'solved', 'published', 'instanceMap'] as const).map((name) => [
        name,
        state[name].slice(),
      ]),
    ),
    members: new Map(
      others.map((name) => [
        name,
        name === 'work' ? copyWork(state) : copyEntry(state[name]),
      ]),
    ),
    counters: {
      operation: state.operation,
      revision: state.revision,
      observation: state.observation,
      containerRevision: state.containerRevision,
      baselineOp: state.baselineOp,
    },
    engine: new Map(
      Object.entries(engineState)
        .filter(
          ([name]) =>
            !['compiled', 'state', 'departed'].includes(name),
        )
        .map(([name, value]) => [
          name,
          name === 'inactive'
            ? copyEntry(value)
            : name === 'idOf'
              ? listHeldIds(engineState)
              : copyList(value),
        ]),
    ),
    notes: captureNotes(state),
    free: new Set(listFree(state)),
  };
}

/** Between two inputs the snapshot is the form: nothing a condition would read differs from what the state holds. */
function listSnapshotDifferences({ snapshot, ...state }: State): string[] {
  return SNAPSHOT_COLUMNS.flatMap((name) =>
    snapshot[name].length !== state[name].length
      ? ['snapshot.' + name + '.length']
      : state[name].flatMap((entry, id) =>
          Object.is(snapshot[name][id], entry)
            ? []
            : ['snapshot.' + name + '[' + id + ']'],
        ),
  );
}

/**
 * List what an undone input left different from the copy taken before it.
 * @param engineState - The form after the input was discarded.
 * @param before - The copy taken before the input.
 * @param isSame - Deep equality.
 * @returns One line per differing entry; none when the whole form is what it was.
 */
export function listFormDifferences(
  engineState: EngineState,
  before: FormCapture,
  isSame: (left: unknown, right: unknown) => boolean,
): string[] {
  const state = engineState.state!;
  const differences = listDefinitionDifferences(engineState.compiled).map(
    (path) => 'definition ' + path,
  );
  for (const [name, entries] of before.columns) {
    const column = state[name] as unknown[];
    if (column.length !== entries.length)
      differences.push(
        name + '.length ' + column.length + ' was ' + entries.length,
      );
    entries.forEach((entry, id) => {
      if (before.free.has(id))
        return void (
          name === 'gen' &&
          Number(column[id]) < Number(entry) &&
          differences.push('gen[' + id + ']')
        );
      if (
        COMPILED.includes(name)
          ? column[id] === entry
          : isSame(copyEntry(column[id]), entry)
      )
        return;
      if (STAMPS[name]?.(state, column[id], before)) return;
      // A listing no reader takes, missing or of an older source, can be made anew (`listNoteDifferences`).
      if (
        (name === 'extrasSrc' || name === 'extrasList') &&
        !before.notes.listed.has(id)
      )
        return;
      differences.push(name + '[' + id + ']');
    });
  }
  for (const [name, entries] of before.identities)
    entries.forEach((entry, id) => {
      if (!before.free.has(id) && !Object.is(state[name][id], entry))
        differences.push(name + '[' + id + '] is another object');
    });
  differences.push(
    ...listSnapshotDifferences(state),
    ...listNoteDifferences(state, before.notes, isSame),
  );
  for (const [name, member] of before.members) {
    const now =
      name === 'work' ? copyWork(state) : copyEntry(state[name as keyof State]);
    if (!isSame(now, member)) differences.push('state.' + name);
  }
  if (state.baselineOp !== state.operation + 1)
    differences.push('state.baselineOp');
  for (const [name, member] of before.engine) {
    const now = engineState[name as keyof EngineState];
    const held =
      name === 'inactive'
        ? copyEntry(now)
        : name === 'idOf'
          ? listHeldIds(engineState)
          : copyList(now);
    if (!isSame(held, member))
      differences.push('engineState.' + name);
  }
  return differences;
}
