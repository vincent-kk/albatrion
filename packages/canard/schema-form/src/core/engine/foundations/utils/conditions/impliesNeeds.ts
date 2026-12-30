import { chooseWay } from './impliesNeeds/chooseWay';
import { findUnmet } from './impliesNeeds/findUnmet';
import { listMentioned } from './impliesNeeds/listMentioned';
import type { Held, Needs } from './types/needs';

/** The most combinations of ways that one comparison follows. Levels that nothing asks for need one each. */
const CASES_LIMIT = 256;

/**
 * Tell whether a declaration applies whenever another one does. Both can come by several ways: on each way of the other one, with all
 * conditions that stand around it there, one way of the declaration has to be met. Only joined conditions that name something the
 * declaration still needs are followed, and two ways that leave the same for the rest are one.
 * @param known - What the other one needs.
 * @param asked - What the declaration needs.
 * @returns False also where the answer takes more combinations than are followed (`CASES_LIMIT`), and where a way is closed only by
 *   conditions that exclude each other and that the declaration does not name.
 */
export function impliesNeeds(known: Needs, asked: Needs): boolean {
  const answers = new Map<string, boolean>();
  let cases = 0;
  const isMet = (held: Held): boolean => {
    const unmet = findUnmet(held, asked);
    if (!unmet || unmet.size === 0) return unmet !== undefined;
    const next = held.open.find(({ ways }) => {
      const mentioned = listMentioned(ways);
      return [...unmet].some((name) => mentioned.has(name));
    });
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
  const wanted = listMentioned([asked]);
  /** Name what can still matter: what the declaration names, and what an open condition can contradict. */
  const nameRest = ({ fixed, names, open }: Held): string => {
    const matters = (name: string) =>
      wanted.has(name) || open.some(({ ways }) => listMentioned(ways).has(name));
    return JSON.stringify([
      [...fixed].filter(([name]) => matters(name)).sort(),
      [...names].filter((name) => wanted.has(name)).sort(),
      open.map(({ name }) => name).sort(),
    ]);
  };
  return isMet({
    fixed: known.fixed,
    names: new Set(known.joined.map(({ name }) => name)),
    open: known.joined,
  });
}
