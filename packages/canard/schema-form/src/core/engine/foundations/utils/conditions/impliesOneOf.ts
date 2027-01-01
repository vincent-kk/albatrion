import { chooseNext } from './impliesOneOf/chooseNext';
import { chooseWay } from './impliesOneOf/chooseWay';
import { findUnmet } from './impliesOneOf/findUnmet';
import { listMentioned } from './impliesOneOf/listMentioned';
import type { Held, Needs } from './types/needs';

/** The most combinations of ways that one question follows. Levels that nothing asks for need one each. */
const CASES_LIMIT = 256;

/** Names the question for one of several declarations, which no condition is. */
const ONE_OF = '';

/**
 * Tell whether one of several declarations applies whenever another one does. Every declaration can come by several ways: on each way of
 * the other one, with all conditions that stand around it there, one way of one of them has to be met, and it can be another one on
 * each. The form with every way written out asks the same of each copy of the other one. Only joined conditions that name something
 * still needed are followed, and two ways that leave the same for the rest are one.
 * @param known - What the other one needs.
 * @param list - What each of the declarations needs.
 * @returns False also where the answer takes more combinations than are followed (`CASES_LIMIT`), and where a way is closed only by
 *   conditions that exclude each other and that no declaration of the list names. The order in which ways or conditions are listed
 *   changes neither. Which combinations are followed first can depend on the authored locations of the conditions (`chooseNext`),
 *   and with it the answer near the limit.
 */
export function impliesOneOf(known: Needs, list: readonly Needs[]): boolean {
  if (list.length === 0) return false;
  // What is known of a list is kept by the list itself, and a caller may add to its own between two questions.
  const ways = [...list];
  const asked: Needs = { fixedAnswers: new Map(), joinedNeeds: [{ name: ONE_OF, ways }] };
  const answers = new Map<string, boolean>();
  let cases = 0;
  const isMet = (held: Held): boolean => {
    const unmet = findUnmet(held, asked);
    if (!unmet || unmet.size === 0) return unmet !== undefined;
    const next = chooseNext(held, unmet);
    if (!next) return false;
    const rest = nameRest(held);
    const answer =
      answers.get(rest) ??
      (++cases <= CASES_LIMIT &&
        next.ways.every((way) => {
          const inner = chooseWay(held, next, way);
          return !inner || isMet(inner);
        }));
    answers.set(rest, answer);
    return answer;
  };
  const wanted = listMentioned(ways);
  /** Name what can still matter: what the declaration names, and what an open condition can contradict. */
  const nameRest = ({ fixedAnswers, names, open }: Held): string => {
    const matters = (name: string) =>
      wanted.has(name) || open.some(({ ways }) => listMentioned(ways).has(name));
    return JSON.stringify([
      [...fixedAnswers].filter(([name]) => matters(name)).sort(),
      [...names].filter((name) => wanted.has(name)).sort(),
      open.map(({ name }) => name).sort(),
    ]);
  };
  return isMet({
    fixedAnswers: known.fixedAnswers,
    names: new Set(known.joinedNeeds.map(({ name }) => name)),
    open: known.joinedNeeds,
  });
}
