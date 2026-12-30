import type { JoinedGates, StrategyGates } from './readStrategyGates';

/** The answers for the ways of joined conditions in one comparison. Several conditions can lead through one. */
type AnswersByWays = Map<readonly StrategyGates[], boolean>;

/** What one way of what is known proves in one comparison, by the name of the condition that is asked for. */
type ProofsByGates = Map<StrategyGates, Map<string, boolean>>;

/**
 * Tell whether a declaration applies whenever another one does. Both can come by several ways: a condition holds where each way
 * of a joined condition that is known proves it, and a joined one that is asked for where one of its ways is proved. Each way is
 * asked once for each condition, so what definitions multiply costs no more. A way is asked with the conditions that all ways
 * have, and not with those of the ways it leads through, so what takes several of them together to prove counts as not proved.
 * @param known - What the other one needs.
 * @param asked - What the declaration needs.
 */
export function implies(known: StrategyGates, asked: StrategyGates): boolean {
  const proofs: ProofsByGates = new Map();
  /** Tell whether a way states a condition itself, or each way through one of its joined conditions proves it. */
  const proves = (
    way: StrategyGates,
    name: string,
    states: (way: StrategyGates) => boolean,
  ): boolean => {
    const met = proofs.get(way) ?? new Map<string, boolean>();
    proofs.set(way, met);
    const answer =
      met.get(name) ??
      (states(way) ||
        way.joined.some(({ ways }) =>
          ways.every((each) => proves(each, name, states)),
        ));
    met.set(name, answer);
    return answer;
  };
  const provesFixed = (way: StrategyGates, key: string, polarity: boolean) =>
    known.fixed.get(key) === polarity ||
    proves(way, key + polarity, ({ fixed }) => fixed.get(key) === polarity);
  const provesJoined = (way: StrategyGates, { name, ways }: JoinedGates) =>
    proves(
      way,
      name,
      (each) =>
        each.joined.some((own) => own.name === name) ||
        ways.some((needed) => provesAll(each, needed)),
    );
  const provesAll = (way: StrategyGates, needed: StrategyGates): boolean =>
    [...needed.fixed].every(([key, polarity]) =>
      provesFixed(way, key, polarity),
    ) && needed.joined.every((each) => provesJoined(way, each));
  return provesAll(known, asked);
}

/** Tell whether two declarations can apply together: one way of each joined condition of either agrees with the other one. */
export const allowsTogether = (
  known: StrategyGates,
  asked: StrategyGates,
): boolean => agrees(known, asked) && agrees(asked, known);

/** Tell whether a declaration can apply by one of its ways while the fixed conditions of another one hold. */
const agrees = (
  known: StrategyGates,
  { fixed, joined }: StrategyGates,
  met: AnswersByWays = new Map(),
): boolean =>
  [...fixed].every(([key, polarity]) => known.fixed.get(key) !== !polarity) &&
  joined.every(({ ways }) => {
    const answer = met.get(ways) ?? ways.some((way) => agrees(known, way, met));
    met.set(ways, answer);
    return answer;
  });
