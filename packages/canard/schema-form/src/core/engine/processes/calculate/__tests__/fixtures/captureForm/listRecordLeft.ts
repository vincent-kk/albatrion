import { isDeepStrictEqual } from 'node:util';

import type { InputRecord } from '../../../structures/state/types/inputRecord';
import type { SettlementWork } from '../../../structures/state/types/settlementWork';
import type { State } from '../../../structures/state/types/state';
import { copyEntry } from '../copyEntry';
import { listWaitingConditions } from './listWaitingConditions';

/** The work of a form at rest, written down here so that a wrong start of the engine's own record shows. */
const EMPTY_WORK: Readonly<Record<keyof SettlementWork, unknown>> = {
  heap: [],
  ruleQueue: new Set(),
  handlerQueue: new Set(),
  retries: new Set(),
  reaches: new Map(),
  overlong: new Set(),
  ended: new Set(),
  flagQueue: new Set(),
  publishQueue: new Set(),
  changedPlaces: new Map(),
  cellQueue: new Set(),
  newlyRead: new Set(),
  layoutQueue: new Set(),
  selected: new Map(),
  entering: new Set(),
  carried: new Set(),
  parked: new Map(),
  cut: new Map(),
  cutByList: new Set(),
  severed: new Set(),
  loaded: new Set(),
  rows: new Set(),
  arrivals: new Map(),
  coveredEntries: new Map(),
  insertedItem: undefined,
  refusedDefaults: new Map(),
  heldRecords: new Map(),
  restless: [],
  restlessHandlers: [],
  compared: undefined,
  waves: 0,
  exceeded: undefined,
};
/** The rest of the record of a form at rest. */
const EMPTY_RECORD: Readonly<
  Record<Exclude<keyof InputRecord, 'work' | 'readingCandidates'>, unknown>
> = {
  reportSources: undefined,
  inputReports: undefined,
  refusedWrites: undefined,
  injections: undefined,
  selectedFailures: undefined,
  ruleFailures: undefined,
  gateFailures: undefined,
  refusedInput: false,
  previousOriginals: undefined,
  sourceTouched: [],
  sourceBefore: [],
  rebinds: new Set(),
  flipped: [],
  committedFlips: undefined,
  retiredNow: [],
  changed: [],
  repairedTwins: { twin: new Set(), solvedTwin: new Set() },
  replacedOutputs: new Map(),
  lastNotify: [],
};

/** Every member of the record of an input. */
export const RECORD_NAMES: ReadonlySet<string> = new Set([
  ...Object.keys(EMPTY_RECORD),
  'work',
  'readingCandidates',
]);

/**
 * List what a form between two inputs still holds of the input before: the members of its record (`InputRecord`) that are
 * not as a form at rest has them.
 * @param state - The form; read only.
 * @returns The names of the members, those of its work as `work.<name>`.
 */
export function listRecordLeft(state: State): string[] {
  const { work, graph, readingCandidates } = state;
  // A form without conditions notes no candidates.
  const candidates = graph.contractGates ? new Set() : undefined;
  const queues = { ...work, heap: listWaitingConditions(work) };
  // The compiled form holds the shared empty list too, and `copyEntry` tells what it holds by identity.
  const record = { ...state, lastNotify: [...state.lastNotify] };
  return [
    ...listFilled(record, EMPTY_RECORD, ''),
    ...listFilled({ readingCandidates }, { readingCandidates: candidates }, ''),
    ...listFilled(queues, EMPTY_WORK, 'work.'),
    ...Object.keys(work)
      .filter((name) => !(name in EMPTY_WORK))
      .map((name) => 'work.' + name),
  ];
}
/** List the members that differ from those of a form at rest. */
const listFilled = (held: object, empty: object, prefix: string): string[] =>
  Object.entries(empty)
    .filter(
      ([name, value]) =>
        !isDeepStrictEqual(
          copyEntry(held[name as keyof object]),
          copyEntry(value),
        ),
    )
    .map(([name]) => prefix + name);
