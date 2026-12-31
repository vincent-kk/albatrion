import { ANSWERS_LIMIT } from '../../../../../../foundations/constants/answersLimit';
import { type InputCount } from '../../../../../../foundations/types/inputMemo';
import { createInputMemo } from '../../../../../../foundations/utils/cache/createInputMemo';
import { keepMemo } from '../../../../../../foundations/utils/cache/keepMemo';
import { readMemo } from '../../../../../../foundations/utils/cache/readMemo';
import { nameFact } from '../../../../../../foundations/utils/cache/nameFact';
import { shortenStandings } from '../../../../../../foundations/utils/ranks/shortenStandings';
import type { RootSurroundings } from '../../../graph/types/graphAdmission';
import type { PlacedStanding, PlaceOrder } from '../../../graph/types/relation';
import { placeStanding, type StandingReader } from './placeStanding';
import { readAround } from './readAround';

/**
 * Create what tells where the declarations stand that those of one group at the root of a template extend. A template compares what its
 * place tells of one group with nothing else, so the ranks are written shorter (`shortenStandings`). In a recursion each level
 * extends what the level above was told: as written, the ranks of one level would be as long as the level is deep, and no level
 * would be told what another one was.
 * @param roots - The declarations of the enclosing template, each once.
 * @param order - How they stand to each other.
 * @param inputs - The count of the form's inputs.
 * @returns A reader that gives one object for the same standings to each other, and one for the same standing of a declaration.
 *   Where other places of the template ask meanwhile, a place that is not asked for some inputs can get equal ones instead.
 */
export function createSurroundingsReader(
  roots: readonly number[],
  order: PlaceOrder,
  inputs: InputCount,
): (read: StandingReader) => RootSurroundings {
  const read = createInputMemo<RootSurroundings>(ANSWERS_LIMIT, inputs);
  const kept = createInputMemo<RootSurroundings>(ANSWERS_LIMIT, inputs);
  const placed = createInputMemo<PlacedStanding>(ANSWERS_LIMIT, inputs);
  /**
   * Give one object for the same standing, so that what extends one that stayed is not asked again when another one moved. All are
   * looked up before a new one is kept: keeping one can forget what this input has not used yet, and a group can have more
   * declarations than the memo has room for.
   */
  const keepPlaced = (standings: readonly PlacedStanding[]): readonly PlacedStanding[] => {
    const names = standings.map((standing) => JSON.stringify(standing));
    const met = names.map((name) => readMemo(placed, name));
    return standings.map((standing, at) => {
      const same = met[at] ?? readMemo(placed, names[at]) ?? standing;
      keepMemo(placed, names[at], same);
      return same;
    });
  };
  return (readStanding) => {
    const key = [...order.read.values()]
      .map((occurrence) => nameFact(readStanding(occurrence)))
      .join();
    const met = readMemo(read, key);
    if (met) return met;
    const [first, last] = (['first', 'last'] as const).map((end) =>
      shortenStandings(
        roots.map((root) =>
          placeStanding({ root, ...ITSELF }, order, readStanding, end),
        ),
      ),
    );
    const standings = keepPlaced(
      roots.map((root, at) => ({
        first: first[at],
        last: last[at],
        isSeveral: root >= 0 && readAround(root, order, readStanding).isSeveral,
      })),
    );
    const told = new Map(roots.map((root, at) => [root, standings[at]]));
    const name = [...told.values()].map(nameFact).join();
    const same = readMemo(kept, name) ?? told;
    keepMemo(kept, name, same);
    keepMemo(read, key, same);
    return same;
  };
}

/** The place of a declaration below itself. */
const ITSELF = { rank: [], depths: [0], position: 0 };
