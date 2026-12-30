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
  /** Keep the last walk from now on: what tells the declarations to others asks for the one the selection has just made. */
  readonly share: () => void;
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
  let isShared = false;
  let last: { readonly name: string; readonly slot: WalkedSlot } | undefined;
  const reader: WalkReader = {
    name: createWalkNamer(walked),
    share: () => {
      isShared = true;
    },
    walk: (name, holds, read) => {
      if (last?.name === name) return last.slot;
      const applied = contributions.flatMap(({ guards }, node) =>
        guards.every(holds) ? [node] : [],
      );
      const surroundings = readSurroundings(walk.order, read);
      const slot = walkSlot(walk, applied, holds, surroundings);
      if (isShared) last = { name, slot };
      return slot;
    },
  };
  readers.set(walk, reader);
  return reader;
}
