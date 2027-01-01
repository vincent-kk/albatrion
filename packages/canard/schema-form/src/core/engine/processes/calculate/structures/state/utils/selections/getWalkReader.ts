import type { InputCount } from '../../../../../../foundations/types/inputMemo';
import type { WalkedAround } from '../../../graph/types/graphAdmission';
import type { SlotWalk } from '../../../graph/types/selection';
import { type AskedWalk, createWalkNamer } from './createWalkNamer';
import type { StandingReader } from './placeStanding';
import { readSurroundings } from './readSurroundings';
import { walkSlot, type WalkedSlot } from './walkSlot';

/** Walks one address. */
interface WalkReader {
  /** Ask all that a walk depends on (`createWalkNamer`). */
  readonly ask: ReturnType<typeof createWalkNamer>;
  /**
   * Keep the last walk of an input from now on: what tells the declarations to others asks for the one the selection has just made.
   * It ends with its input, so that no input does another work after what a form of the same graph was asked before.
   * @param inputs - The count of the inputs.
   */
  readonly share: (inputs: InputCount) => void;
  /**
   * Walk the ways that are open.
   * @param asked - What the walk depends on.
   * @param read - Reads where a declaration around stands at the place.
   */
  readonly walk: (asked: AskedWalk, read: StandingReader) => WalkedSlot;
}

/** One reader for each address. */
const readers = new WeakMap<SlotWalk, WalkReader>();

/**
 * Get what walks an address.
 * @param walked - The ways to the contributions of the address, which always belong to these contributions.
 */
export function getWalkReader(
  walked: Pick<WalkedAround, 'walk' | 'contributions'>,
): WalkReader {
  const { walk } = walked;
  const known = readers.get(walk);
  if (known) return known;
  let shared: InputCount | undefined;
  let last: { readonly name: string; readonly input: number; readonly slot: WalkedSlot } | undefined;
  const reader: WalkReader = {
    ask: createWalkNamer(walked),
    share: (inputs) => {
      shared = inputs;
    },
    walk: ({ name, appliedPositions, areHeld }, read) => {
      if (last?.name === name && last.input === shared?.count) return last.slot;
      const surroundings = readSurroundings(walk.order, read);
      const slot = walkSlot(walk, appliedPositions, areHeld, surroundings);
      if (shared) last = { name, input: shared.count, slot };
      return slot;
    },
  };
  readers.set(walk, reader);
  return reader;
}
