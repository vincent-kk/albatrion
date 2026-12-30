import { nameFact } from '../../../../../../foundations/utils/cache/nameFact';
import type { WalkedAround } from '../../../graph/types/graphAdmission';
import type { GateCoordinate } from '../../../graph/types/selection';
import { listGuards } from '../../../graph/utils/walks/listGuards';
import type { StandingReader } from './placeStanding';

/**
 * Create what names all that a walk over an address depends on: which conditions hold, and where the declarations stand at which an
 * open way begins. Two walks of one name have one answer, wherever they are asked. Where only closed ways begin is not read,
 * because each of these places is told by a walk of its own.
 * @param walked - The ways to the contributions of the address.
 * @returns A function of what tells whether a condition holds and what reads where a declaration around stands.
 */
export function createWalkNamer(
  walked: Pick<WalkedAround, 'walk' | 'contributions'>,
): (
  holds: (guard: GateCoordinate) => boolean,
  read: StandingReader,
) => string {
  const asked = listGuards(walked);
  const { walk, contributions } = walked;
  const entrances = walk.ways.flatMap((ways, node) => {
    // One of several copies of a declaration opens the ways for all, and what leads to others has no conditions but those of its ways.
    const isAlone = node < walk.count && !walk.copies?.has(node);
    const own = isAlone ? contributions[node].guards : [];
    return ways.flatMap(({ standing, guards }) => {
      const occurrence = standing && walk.order.read.get(standing.root);
      return occurrence === undefined
        ? []
        : [{ guards: [...own, ...guards], occurrence }];
    });
  });
  return (holds, read) => {
    const held = asked.map((guard) => (holds(guard) ? 1 : 0)).join('');
    const begun = entrances.filter(({ guards }) => guards.every(holds));
    return (
      held + begun.map(({ occurrence }) => nameFact(read(occurrence))).join('')
    );
  };
}
