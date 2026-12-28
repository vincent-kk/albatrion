import { removeUndefined } from '@winglet/common-utils/object';

import { COPY_REMOVE_UNDEFINED_OPTIONS } from '../../structures/state/constants/copyRemoveUndefinedOptions';
import type { State } from '../../structures/state/types/state';
import { readExtras } from '../../structures/state/utils/readings/readExtras';
import { copyEntry } from './copyEntry';
import { isDefinition } from './keepDefinitions';

/** What a form notes of one object it stores. */
interface ObjectNote {
  /** Whether every name of the record is a key of its object (`State.ownRecords`). */
  readonly isOwn: boolean;
  /** The copy each kind of output shows of the object, and what that copy held. */
  readonly copies: Record<
    CopyColumn,
    { readonly shown: unknown; readonly content: unknown }
  >;
}
/** Where a state keeps the copies of what it stores. */
const COPY_COLUMNS = ['publishedCopies', 'solvedCopies'] as const;
type CopyColumn = (typeof COPY_COLUMNS)[number];

/** The source and the declared keys a listing was made with. */
type Listing = readonly [source: unknown, declared: unknown];

/** What a form notes of the objects it stores. Only the object leads to its note, so the notes cannot be listed. */
export interface FormNotes {
  readonly objects: ReadonlyMap<object, ObjectNote>;
  /**
   * The listing of undeclared keys at every address slot where it is one of the source stored there, so a reader takes
   * it. A reader looks at the objects themselves (`readExtras`).
   */
  readonly listed: ReadonlyMap<number, Listing>;
}

/** Where a form holds the objects it can note something of. */
const HOLDERS = [
  'stored',
  'ownRows',
  'unplaced',
  'original',
  'loadData',
] as const;

/**
 * Copy what a form notes of the objects it stores.
 * @param state - The state between two operations.
 * @returns The copy `listNoteDifferences` compares with.
 */
export function captureNotes(state: State): FormNotes {
  const objects = new Map<object, ObjectNote>();
  for (const name of HOLDERS)
    for (const object of collectObjects(state[name])) {
      const readCopy = (column: CopyColumn) => {
        const shown = state[column].get(object);
        return { shown, content: copyEntry(shown) };
      };
      objects.set(object, {
        isOwn: state.ownRecords.has(object),
        copies: {
          publishedCopies: readCopy('publishedCopies'),
          solvedCopies: readCopy('solvedCopies'),
        },
      });
    }
  return {
    objects,
    listed: new Map(
      [...state.slot.keys()]
        .filter((slot) => isListed(state, slot))
        .map((slot) => {
          const [source, declared] = state.extrasSrc[slot]!;
          return [slot, [source, declared]];
        }),
    ),
  };
}

/** Collect every object of a value but the compiled form. */
function collectObjects(value: unknown, met = new Set<object>()): Set<object> {
  if (typeof value !== 'object' || value === null) return met;
  if (isDefinition(value) || met.has(value)) return met;
  met.add(value);
  const members =
    value instanceof Map || value instanceof Set
      ? value.values()
      : Object.values(value);
  for (const member of members) collectObjects(member, met);
  return met;
}

/** Tell whether the listing of undeclared keys at an address slot is one of the source stored there. */
const isListed = (state: State, slot: number): boolean =>
  state.extrasSrc[slot]?.[0] === state.stored[slot] &&
  state.extrasSrc[slot] !== undefined;

/**
 * List the notes a form cannot use after an undone input: another note of an object it holds again, and a note made
 * since that is not what the object gives.
 * @param state - The state after the input was undone.
 * @param before - The copy taken before the input.
 * @param isSame - Deep equality.
 * @returns One line per note.
 */
export function listNoteDifferences(
  state: State,
  before: FormNotes,
  isSame: (left: unknown, right: unknown) => boolean,
): string[] {
  const differences: string[] = [];
  for (const [object, { isOwn, copies }] of before.objects) {
    if (state.ownRecords.has(object) !== isOwn)
      differences.push('ownRecords of ' + JSON.stringify(object));
    for (const column of COPY_COLUMNS) {
      const { shown, content } = copies[column];
      const now = state[column].get(object);
      // A copy made since is one of the object; none is known by `undefined` alone (`readStoredCopy`).
      const made =
        now === undefined
          ? undefined
          : copyEntry(removeUndefined(object, COPY_REMOVE_UNDEFINED_OPTIONS));
      const isKept = shown === undefined || now === shown;
      const wanted = shown === undefined ? made : content;
      if (!isKept || !isSame(copyEntry(now), wanted))
        differences.push(column + ' of ' + JSON.stringify(object));
    }
  }
  for (const [slot, listing] of before.listed)
    if (listing.some((member, at) => state.extrasSrc[slot]?.[at] !== member))
      differences.push('extrasSrc[' + slot + '] is of another object');
  // The counters of a script are left out, because the reading below is none of the form.
  const bare: State = {
    ...state,
    extrasSrc: [],
    extrasList: [],
    instrument: undefined,
  };
  state.slot.forEach((slot, id) => {
    const declared =
      state.contentTemplate[id]!.childByKey[state.contentLocal[id]!];
    if (!isListed(state, slot) || state.extrasSrc[slot]![1] !== declared)
      return;
    readExtras(bare, id, slot);
    if (!isSame(state.extrasList[slot], bare.extrasList[slot]))
      differences.push('extrasList[' + slot + '] is not of its source');
  });
  return differences;
}
