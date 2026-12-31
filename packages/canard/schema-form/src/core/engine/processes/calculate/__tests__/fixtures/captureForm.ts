import type { EngineState } from '../../structures/state/types/engineState';
import { OCCURRENCE_COLUMNS } from '../../structures/state/types/occurrenceTable';
import type { State } from '../../structures/state/types/state';
import { copyHolder } from './captureForm/copyHolder';
import { identify } from './captureForm/identify';
import { isStampLeft } from './captureForm/isStampLeft';
import {
  type Counters,
  copyCounters,
  listCounterDifferences,
} from './captureForm/listCounterDifferences';
import { listFree } from './captureForm/listFree';
import { RECORD_NAMES, listRecordLeft } from './captureForm/listRecordLeft';
import { listSnapshotDifferences } from './captureForm/listSnapshotDifferences';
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

/** Columns that hold compiled objects and functions, compared by identity. */
const COMPILED: readonly Column[] = [
  'template',
  'contentTemplate',
  'selectionAt',
  'placeChild',
  'installValue',
  'readAccepted',
  'formulaAt',
];
/**
 * Columns whose sets are walked in the order the readers registered. An undone removal puts a reader back at the end, so
 * two rules can run in another order afterwards, with the same values (step 05, `CARRIED-OVER.md`). An undone
 * registration leaves an empty set where there was none.
 */
const READERS: readonly Column[] = ['extReaders', 'cellReaders'];
/**
 * Orders the watched positions of a list, which an undone input puts back in another order as it does with the readers
 * (`READERS`). The positions, the cells of each and the order of these cells are compared.
 */
const byPosition = ([left]: [number, unknown], [right]: [number, unknown]): number =>
  left - right;
/** Columns whose objects an undone input gives back themselves; other copies with the same content are not enough. */
const IDENTICAL = [
  'stored',
  'solved',
  'published',
  'ownRows',
  'original',
  // `retireItem` tells a recursive region from the row around it by the map alone.
  'instanceMap',
  'contentMap',
] as const;
/** Members of the state that are compared another way. */
const COMPARED_APART: ReadonlySet<string> = new Set([
  ...OCCURRENCE_COLUMNS,
  ...RECORD_NAMES,
  'operation',
  'revision',
  'observation',
  'containerRevision',
  'baselineOp',
  // With the state itself, which `decisions` is a column of.
  'snapshot',
  'decisions',
  // By the object they tell of; neither can be listed.
  'ownRecords',
  'publishedCopies',
  'solvedCopies',
]);

/** Copy an entry of a column for a comparison. */
const copyColumnEntry = (name: Column, entry: unknown): unknown => {
  if (COMPILED.includes(name)) return entry;
  if (name === 'watch' && entry instanceof Map)
    return copyEntry(new Map([...entry].sort(byPosition)));
  if (!READERS.includes(name)) return copyEntry(entry);
  const readers = [...((entry ?? []) as Iterable<number>)];
  return readers.sort((left, right) => left - right);
};

/** Copy the members of the state that belong to no occurrence and to no input. */
function copyMembers(state: State): Map<string, unknown> {
  const { loadData, instrument } = state;
  return new Map<string, unknown>([
    ...Object.entries(state)
      .filter(([name]) => !COMPARED_APART.has(name))
      .map(([name, value]) => [name, copyEntry(value)] as const),
    ['the object of loadData', identify(loadData)],
    // Check counters outside the form, which an undone input raises as well.
    ['instrument', identify(instrument)],
    ['a member', Object.keys(state).sort()],
  ]);
}
/** Copy the members of the engine state beside the state. The lifetimes that ended are dropped as the next input begins. */
function copyEngine(engineState: EngineState): Map<string, unknown> {
  const { compiled, state, departed, context, idOf, ...rest } = engineState;
  return new Map<string, unknown>([
    ...Object.entries(rest).map(
      ([name, value]) => [name, copyHolder(value)] as const,
    ),
    ['context', identify(context)],
    ['compiled', identify(compiled)],
    ['idOf', [...idOf].filter(([ref]) => !departed.includes(ref))],
    ['a member', Object.keys(engineState).sort()],
  ]);
}

/** What a form held, copied so that a later write cannot change it. */
export interface FormCapture {
  readonly columns: ReadonlyMap<Column, readonly unknown[]>;
  /**
   * The entries of `IDENTICAL` themselves. A free range is not compared: an undone input that took one leaves its map
   * there, and no input reads it, because the row that takes the range next brings a map of its own.
   */
  readonly identities: ReadonlyMap<Column, readonly unknown[]>;
  readonly members: ReadonlyMap<string, unknown>;
  readonly counters: Counters;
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
  return {
    // A column can have holes, which `map` would pass over.
    columns: new Map(
      OCCURRENCE_COLUMNS.map((name) => [
        name,
        Array.from<unknown, unknown>(state[name], (entry) =>
          copyColumnEntry(name, entry),
        ),
      ]),
    ),
    identities: new Map(
      IDENTICAL.map((name) => [name, Array.from<unknown>(state[name])]),
    ),
    members: copyMembers(state),
    counters: copyCounters(state),
    engine: copyEngine(engineState),
    notes: captureNotes(state),
    free: new Set(listFree(state)),
  };
}

/** List the entries of the columns that differ, those of a free range left out. */
function listColumnDifferences(
  state: State,
  { columns, identities, counters, notes, free }: FormCapture,
  isSame: (left: unknown, right: unknown) => boolean,
): string[] {
  const differences: string[] = [];
  for (const [name, entries] of columns) {
    const column: readonly unknown[] = state[name];
    if (column.length !== entries.length)
      differences.push(
        name + '.length ' + column.length + ' was ' + entries.length,
      );
    const kept = identities.get(name);
    for (const [id, entry] of entries.entries()) {
      // A later instance resets every column of a free range, and the generation only has to keep growing.
      const isGrown = name === 'gen' && Number(column[id]) >= Number(entry);
      if (free.has(id) && (name !== 'gen' || isGrown)) continue;
      const now = copyColumnEntry(name, column[id]);
      const isHeld = COMPILED.includes(name)
        ? now === entry
        : isSame(now, entry);
      if (isHeld) {
        if (kept && !Object.is(column[id], kept[id]))
          differences.push(name + '[' + id + '] is another object');
        continue;
      }
      if (isStampLeft(state, name, id, counters)) continue;
      // A listing no reader takes, missing or of an older source, can be made anew (`listNoteDifferences`).
      const isListing = name === 'extrasSrc' || name === 'extrasList';
      if (isListing && !notes.listed.has(id)) continue;
      differences.push(name + '[' + id + ']');
    }
  }
  return differences;
}

/**
 * List what an undone input left different from the copy taken before it, and what the form still holds of any input.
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
  const listChanged = (
    now: ReadonlyMap<string, unknown>,
    kept: ReadonlyMap<string, unknown>,
  ): string[] =>
    [...new Set([...now.keys(), ...kept.keys()])].filter(
      (name) => !isSame(now.get(name), kept.get(name)),
    );
  return [
    ...listDefinitionDifferences(engineState.compiled).map(
      (path) => 'definition ' + path,
    ),
    ...listColumnDifferences(state, before, isSame),
    ...listSnapshotDifferences(state),
    ...listNoteDifferences(state, before.notes, isSame),
    ...listChanged(copyMembers(state), before.members).map(
      (name) => 'state.' + name,
    ),
    ...listCounterDifferences(state, before.counters),
    ...listRecordLeft(state).map((name) => 'record ' + name),
    ...listChanged(copyEngine(engineState), before.engine).map(
      (name) => 'engineState.' + name,
    ),
  ];
}
