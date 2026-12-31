import type { Held, JoinedNeeds, Needs } from '../types/needs';

/**
 * Follow one way of a joined condition that holds.
 * @param held - The conditions that hold before.
 * @param joined - The condition; one of those of which no way is chosen.
 * @param way - One of its ways.
 * @returns What holds then, or undefined for a way that contradicts what holds.
 */
export function chooseWay(
  held: Held,
  joined: JoinedNeeds,
  way: Needs,
): Held | undefined {
  const fixed = new Map(held.fixedAnswers);
  for (const [name, polarity] of way.fixedAnswers) {
    if (fixed.get(name) === !polarity) return undefined;
    fixed.set(name, polarity);
  }
  const inner = way.joinedNeeds.filter(({ name }) => !held.names.has(name));
  return {
    fixedAnswers: fixed,
    names: new Set([...held.names, ...inner.map(({ name }) => name)]),
    open: [...held.open.filter((each) => each !== joined), ...inner],
  };
}
