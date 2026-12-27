import { SNAPSHOT_COLUMNS } from '../../structures/state/constants/snapshotColumns';
import type { EngineState } from '../../structures/state/types/engineState';
import {
  type ExternalReaders,
  OCCURRENCE_COLUMNS,
} from '../../structures/state/types/occurrenceTable';
import type { State } from '../../structures/state/types/state';
import {
  isDefinition,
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
/** Form-level members an operation empties or sets before it reads them. */
const SCRATCH: readonly (keyof State)[] = [
  'changed',
  'lastNotify',
  'readingCandidates',
  'journalColumn',
  'journalAt',
  'journalBefore',
  'journalUndo',
  'reportSources',
  'inputReports',
  'gateFailures',
  'ruleFailures',
  'selectedFailures',
  'refusedInput',
  'sourceTouched',
  'sourceBefore',
  'committedFlips',
  'publishedCopies',
  'injections',
  'buckets',
  'childOccurrences',
  // Compared with the state itself (`listSnapshotDifferences`).
  'snapshot',
  'decisions',
];
/** Counters that never go back, with the least an undone operation leaves. */
const COUNTERS = [
  'operation',
  'revision',
  'observation',
  'containerRevision',
  'baselineOp',
] as const;

/** Copy containers and collections; keep every other value, definitions and compiled entries included, by identity. */
function copy(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(copy);
  if (isExternalReaders(value) && value.cells)
    return [new Set(value), new Set(value.cells)];
  if (value instanceof Set) return value.size ? new Set(value) : undefined;
  if (value instanceof Map)
    return new Map([...value].map(([key, entry]) => [key, copy(entry)]));
  if (typeof value !== 'object' || value === null) return value;
  if (
    isDefinition(value) ||
    Object.getPrototypeOf(value) !== Object.prototype ||
    'count' in value ||
    'heap' in value
  )
    return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, entry]) => [key, copy(entry)]),
  );
}

/** Copy what a settlement left to do, its ordered queue included. An empty set reads as undefined. */
export const copyWork = ({ work: { heap, ...rest } }: Pick<State, 'work'>): unknown => ({
  heap: heap.toArray(),
  ...(copy(rest) as object),
});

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
function listFree({ freeRanges, template }: State): Set<number> {
  const regions = new Set(
    template.flatMap(({ propertyRegions }) => [
      ...(propertyRegions?.values() ?? []),
    ]),
  );
  return new Set(
    [...freeRanges].flatMap(([graph, bases]) => {
      // The root of a recursive region is the property that opened it, which stays with its parent.
      const length = regions.has(graph) ? graph.count - 1 : graph.count;
      return bases.flatMap((base) =>
        Array.from({ length }, (_, index) => base + index),
      );
    }),
  );
}

/** What a form held, copied so that a later write cannot change it. */
export interface FormCapture {
  readonly columns: ReadonlyMap<Column, readonly unknown[]>;
  /** The stored, solved and published values by identity: an undone input gives the same objects back. */
  readonly identities: ReadonlyMap<Column, readonly unknown[]>;
  readonly members: ReadonlyMap<string, unknown>;
  readonly counters: Readonly<Record<(typeof COUNTERS)[number], number>>;
  readonly engine: ReadonlyMap<string, unknown>;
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
      !SCRATCH.includes(name) &&
      !(COUNTERS as readonly string[]).includes(name),
  );
  return {
    columns: new Map(
      OCCURRENCE_COLUMNS.map((name) => [
        name,
        (state[name] as unknown[]).map(COMPILED.includes(name) ? keep : copy),
      ]),
    ),
    identities: new Map(
      (['stored', 'solved', 'published'] as const).map((name) => [
        name,
        state[name].slice(),
      ]),
    ),
    members: new Map(
      others.map((name) => [
        name,
        name === 'work' ? copyWork(state) : copy(state[name]),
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
            !['compiled', 'state', 'guard', 'childLayouts', 'departed'].includes(
              name,
            ),
        )
        .map(([name, value]) => [
          name,
          name === 'inactive'
            ? copy(value)
            : name === 'idOf'
              ? listHeldIds(engineState)
              : copyList(value),
        ]),
    ),
    free: listFree(state),
  };
}

/** Between two inputs the snapshot is the form: nothing a condition would read differs from what the state holds. */
function listSnapshotDifferences({ snapshot, ...state }: State): string[] {
  const { rows } = state.work;
  const copied = snapshot.work.rows;
  const hasSameRows =
    copied.size === rows.size && [...copied].every((row) => rows.has(row));
  return SNAPSHOT_COLUMNS.flatMap((name) =>
    snapshot[name].length !== state[name].length
      ? ['snapshot.' + name + '.length']
      : state[name].flatMap((entry, id) =>
          Object.is(snapshot[name][id], entry)
            ? []
            : ['snapshot.' + name + '[' + id + ']'],
        ),
  ).concat(hasSameRows ? [] : ['snapshot.work.rows']);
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
          : isSame(copy(column[id]), entry)
      )
        return;
      if (STAMPS[name]?.(state, column[id], before)) return;
      // Undeclared keys never listed before, or listed from an older source, may have been listed since.
      const listed = before.columns.get('extrasSrc')![id] as
        | readonly unknown[]
        | undefined;
      if (
        (name === 'extrasSrc' || name === 'extrasList') &&
        (!listed || !isSame(listed[0], copy(state.stored[id])))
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
  differences.push(...listSnapshotDifferences(state));
  for (const [name, member] of before.members) {
    const now =
      name === 'work' ? copyWork(state) : copy(state[name as keyof State]);
    if (!isSame(now, member)) differences.push('state.' + name);
  }
  if ([...state.buckets, ...state.childOccurrences].some((list) => list?.length))
    differences.push('state.buckets or childOccurrences');
  if (state.baselineOp !== state.operation + 1)
    differences.push('state.baselineOp');
  // An input stopped before its operation began leaves the journal of the last one, which the next one empties.
  const hasBegun = state.operation !== before.counters.operation;
  if (
    state.injections ||
    (hasBegun && (state.journalAt.length || state.journalUndo.length))
  )
    differences.push('state.injections or journal');
  for (const [name, member] of before.engine) {
    const now = engineState[name as keyof EngineState];
    const held =
      name === 'inactive'
        ? copy(now)
        : name === 'idOf'
          ? listHeldIds(engineState)
          : copyList(now);
    if (!isSame(held, member))
      differences.push('engineState.' + name);
  }
  return differences;
}
/** Tell whether an entry holds readers, whose position cells are listed a second time. */
function isExternalReaders(value: unknown): value is ExternalReaders {
  return value instanceof Set && 'cells' in value;
}
