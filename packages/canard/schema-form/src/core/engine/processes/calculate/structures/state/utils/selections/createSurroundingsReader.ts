import { ANSWERS_LIMIT } from '../../../../../../foundations/constants/answersLimit';
import {
  createInputMemo,
  type InputCount,
  keepMemo,
  readMemo,
} from '../../../../../../foundations/utils/cache/inputMemo';
import { nameFact } from '../../../../../../foundations/utils/cache/nameFact';
import { shortenStandings } from '../../../../../../foundations/utils/ranks/shortenStandings';
import type { RootSurroundings } from '../../../graph/types/graphAdmission';
import type { PlacedStanding, PlaceOrder } from '../../../graph/types/relation';
import { placeStanding, readAround, type StandingReader } from './placeStanding';

/**
 * Create what tells where the declarations stand that those of one group at the root of a template extend. A template compares what its
 * place tells of one group with nothing else, so the ranks are written shorter (`shortenStandings`). In a recursion each level
 * extends what the level above was told: as written, the ranks of one level would be as long as the level is deep, and no level
 * would be told what another one was.
 * @param roots - The declarations of the enclosing template, each once.
 * @param order - How they stand to each other.
 * @param inputs - The count of the form's inputs.
 * @returns A reader that gives one object for the same standings to each other, and one for the same standing of a declaration.
 */
export function createSurroundingsReader(
  roots: readonly number[],
  order: PlaceOrder,
  inputs: InputCount,
): (read: StandingReader) => RootSurroundings {
  const read = createInputMemo<RootSurroundings>(ANSWERS_LIMIT, inputs);
  const kept = createInputMemo<RootSurroundings>(ANSWERS_LIMIT, inputs);
  const placed = createInputMemo<PlacedStanding>(ANSWERS_LIMIT, inputs);
  /** Give one object for the same standing, so that what extends one that stayed is not asked again when another one moved. */
  const keepPlaced = (standing: PlacedStanding): PlacedStanding => {
    const name = JSON.stringify(standing);
    const same = readMemo(placed, name) ?? standing;
    keepMemo(placed, name, same);
    return same;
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
    const told = new Map(
      roots.map((root, at) => [
        root,
        keepPlaced({
          first: first[at],
          last: last[at],
          isSeveral:
            root >= 0 && readAround(root, order, readStanding).isSeveral,
        }),
      ]),
    );
    const name = [...told.values()].map(nameFact).join();
    const same = readMemo(kept, name) ?? told;
    keepMemo(kept, name, same);
    keepMemo(read, key, same);
    return same;
  };
}

/** The place of a declaration below itself. */
const ITSELF = { rank: [], depths: [0], position: 0 };
