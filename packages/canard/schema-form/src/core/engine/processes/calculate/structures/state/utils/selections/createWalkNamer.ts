import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import { nameFact } from '../../../../../../foundations/utils/cache/nameFact';
import type { WalkedAround } from '../../../graph/types/graphAdmission';
import type { GateCoordinate } from '../../../graph/types/selection';
import { numberGuards } from './createWalkNamer/numberGuards';
import type { StandingReader } from './placeStanding';

/** What a walk over an address depends on, asked once. */
export interface AskedWalk {
  /** Names the answers: two walks of one name have one answer, wherever they are asked. */
  readonly name: string;
  /** The positions of the contributions that apply. */
  readonly appliedPositions: readonly number[];
  /** Tells from the answers whether every condition of a list holds, which is a list of the address. */
  readonly areHeld: (guards: readonly GateCoordinate[]) => boolean;
}

/**
 * Create what asks all that a walk over an address depends on: which conditions hold, and where the declarations stand at which an
 * open way begins. A condition is asked once, however many ways it lies on: each way below nested fields has the conditions of all
 * levels above. Where nothing applies the first refused condition of each contribution is enough. Where only closed ways begin is not read, because each of these places is told by a walk of its own.
 * @param walked - The ways to the contributions of the address.
 * @returns A function of what tells whether a condition holds and what reads where a declaration around stands.
 */
export function createWalkNamer(
  walked: Pick<WalkedAround, 'walk' | 'contributions'>,
): (
  holds: (guard: GateCoordinate) => boolean,
  read: StandingReader,
) => AskedWalk {
  const { walk, contributions } = walked;
  const entrances = walk.ways.flatMap((ways, node) => {
    // One of several copies of a declaration opens the ways for all, and what leads to others has no conditions but those of its ways.
    const isAlone = node < walk.count && !walk.copies?.has(node);
    return ways.flatMap(({ standing, guards }) => {
      const occurrence = standing && walk.order.read.get(standing.root);
      return occurrence === undefined
        ? []
        : [{ alone: isAlone ? contributions[node].guards : undefined, guards, occurrence }];
    });
  });
  const { distinct, numbers, own } = numberGuards(walked);
  return (holds, read) => {
    const answers: (boolean | undefined)[] = [];
    const answer = (number: number): boolean => (answers[number] ??= holds(distinct[number]));
    const applied: number[] = [];
    for (let node = 0; node < own.length; node++) if (own[node].every(answer)) applied.push(node);
    if (applied.length === 0) return NOTHING_APPLIES;
    const known = new Map<readonly GateCoordinate[], boolean>();
    const areHeld = (guards: readonly GateCoordinate[]): boolean => {
      const knownAnswer = known.get(guards);
      if (knownAnswer !== undefined) return knownAnswer;
      const isHeld = numbers.get(guards)!.every(answer);
      known.set(guards, isHeld);
      return isHeld;
    };
    let name = '';
    for (let number = 0; number < distinct.length; number++) name += answer(number) ? '1' : '0';
    for (const { alone, guards, occurrence } of entrances)
      if ((!alone || areHeld(alone)) && areHeld(guards)) name += nameFact(read(occurrence));
    return { name, appliedPositions: applied, areHeld };
  };
}

/** Every walk that no contribution applies to. Whatever the other conditions are, it gives nothing. */
const NOTHING_APPLIES: AskedWalk = Object.freeze({
  name: 'none',
  appliedPositions: EMPTY_ARRAY,
  areHeld: () => false,
});
