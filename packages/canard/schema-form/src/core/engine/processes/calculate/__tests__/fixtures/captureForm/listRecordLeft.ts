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
  reaches: new Map(),
  overlongLists: new Set(),
  endedOccurrences: new Set(),
  flagQueue: new Set(),
  publishQueue: new Set(),
  changedPlaces: new Map(),
  cellQueue: new Set(),
  newlyReadContainers: new Set(),
  layoutQueue: new Set(),
  deepFields: new Set(),
  grownLevels: new Map(),
  grownCount: 0,
  selectedFacts: new Map(),
  enteringFields: new Set(),
  carriedMemories: new Map(),
  formerSlots: new Map(),
  parkedValues: new Map(),
  freshObjects: undefined,
  cutContainers: new Map(),
  listCutContainers: new Set(),
  severedFields: new Set(),
  loadedContainers: new Set(),
  rows: new Set(),
  arrivals: new Map(),
  coveredEntries: new Map(),
  insertedItem: undefined,
  closedNames: new Set(),
  closedRows: new Map(),
  refusedDefaults: new Map(),
  heldRecords: new Map(),
  restlessRules: [],
  restlessHandlers: [],
  comparedPairs: undefined,
  waves: 0,
  exceededLimit: undefined,
};
/** The rest of the record of a form at rest. */
const EMPTY_RECORD: Readonly<
  Record<Exclude<keyof InputRecord, 'work'>, unknown>
> = {
  reportSources: undefined,
  inputReports: undefined,
  refusedWrites: undefined,
  injections: undefined,
  selectedFailures: undefined,
  ruleFailures: undefined,
  gateFailures: undefined,
  hasRefusedInput: false,
  previousOriginals: undefined,
  touchedSlots: [],
  formerSources: [],
  rebinds: new Set(),
  flippedOccurrences: [],
  retiredInstances: [],
  changedOccurrences: [],
  readingCandidates: new Set(),
  repairedTwins: { twin: new Set(), solvedTwin: new Set() },
  replacedOutputs: new Map(),
  lastNotify: [],
};

/** Every member of the record of an input. */
export const RECORD_NAMES: ReadonlySet<string> = new Set([
  ...Object.keys(EMPTY_RECORD),
  'work',
]);

/**
 * List what a form between two inputs still holds of the input before: the members of its record (`InputRecord`) that are
 * not as a form at rest has them.
 * @param state - The form; read only.
 * @returns The names of the members, those of its work as `work.<name>`.
 */
export function listRecordLeft(state: State): string[] {
  const { work } = state;
  const queues = { ...work, heap: listWaitingConditions(work) };
  // The compiled form holds the shared empty list too, and `copyEntry` tells what it holds by identity.
  const record = { ...state, lastNotify: [...state.lastNotify] };
  return [
    ...listFilled(record, EMPTY_RECORD, ''),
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
