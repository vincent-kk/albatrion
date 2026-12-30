import type { InputCount } from '../../../../../../foundations/utils/cache/inputMemo';
import type { WalkedAround } from '../../../graph/types/graphAdmission';
import type { GateCoordinate, SlotWalk } from '../../../graph/types/selection';
import { createWalkNamer } from './createWalkNamer';
import type { StandingReader } from './placeStanding';
import { readSurroundings } from './readSurroundings';
import { walkSlot, type WalkedSlot } from './walkSlot';

/** Walks one address. */
interface WalkReader {
  /** Name all that a walk depends on (`createWalkNamer`). */
  readonly name: ReturnType<typeof createWalkNamer>;
  /**
   * Keep the last walk of an input from now on: what tells the declarations to others asks for the one the selection has just made.
   * It ends with its input, so that no input does another work after what a form of the same graph was asked before.
   * @param inputs - The count of the inputs.
   */
  readonly share: (inputs: InputCount) => void;
  /**
   * Walk the ways that are open.
   * @param name - The name for these conditions and places.
   */
  readonly walk: (
    name: string,
    holds: (guard: GateCoordinate) => boolean,
    read: StandingReader,
  ) => WalkedSlot;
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
  const { walk, contributions } = walked;
  const known = readers.get(walk);
  if (known) return known;
  let shared: InputCount | undefined;
  let last: { readonly name: string; readonly input: number; readonly slot: WalkedSlot } | undefined;
  const reader: WalkReader = {
    name: createWalkNamer(walked),
    share: (inputs) => {
      shared = inputs;
    },
    walk: (name, holds, read) => {
      if (last?.name === name && last.input === shared?.count) return last.slot;
      const applied = contributions.flatMap(({ guards }, node) =>
        guards.every(holds) ? [node] : [],
      );
      const surroundings = readSurroundings(walk.order, read);
      const slot = walkSlot(walk, applied, holds, surroundings);
      if (shared) last = { name, input: shared.count, slot };
      return slot;
    },
  };
  readers.set(walk, reader);
  return reader;
}
