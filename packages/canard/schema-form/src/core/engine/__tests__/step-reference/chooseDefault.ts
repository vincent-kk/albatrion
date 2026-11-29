import { atOrBelow } from './atOrBelow';
import { comparePosition } from './comparePosition';
import { defaultDependencies } from './defaultDependencies';
import type { Field } from './types';

/** One ready choice and the targets whose priority was decided by text order. */
interface Choice {
  /** Candidate selected for the next write. */
  field: Field;
  /** Ready contenders, including the chosen field, when authored order breaks a tie. */
  orderPeers: readonly string[];
}

/**
 * Choose a candidate from a ready component of the default order.
 * @param fields - All fields supplying selectable defaults and Solve inputs.
 * @param candidates - Fields meeting the eligibility rules in the current Solve.
 * @param pending - Still-empty fields that could receive a default in this operation.
 * @returns The candidate and any contenders ordered by document and array position.
 */
export function chooseDefault(
  fields: Field[],
  candidates: Field[],
  pending: Field[],
): Choice | undefined {
  if (candidates.length <= 1)
    return candidates.map((field) => ({ field, orderPeers: [] }))[0];
  const selections = defaultDependencies(fields);
  const eligible = new Set(candidates);
  const possible = pending.filter(
    (field) =>
      eligible.has(field) ||
      field.template.base.defaultValue !== undefined ||
      selections.has(field.path),
  );
  const dependencies = possible.map((target) => {
    const inputs = [...selections]
      .filter(([selection]) => atOrBelow(selection, target.path))
      .flatMap(([, paths]) => [...paths]);
    return possible.flatMap((source, index) =>
      source !== target &&
      (atOrBelow(source.path, target.path) ||
        inputs.some(
          (path) =>
            atOrBelow(path, source.path) || atOrBelow(source.path, path),
        ))
        ? [index]
        : [],
    );
  });
  const ancestors = dependencies.map((paths) => {
    const reachable = new Set(paths);
    for (const index of reachable)
      for (const dependency of dependencies[index]) reachable.add(dependency);
    return reachable;
  });
  const groupOf = ancestors.map((reads, index) =>
    [...reads].reduce(
      (group, other) =>
        ancestors[other].has(index) ? Math.min(group, other) : group,
      index,
    ),
  );
  const awaiting = new Set(
    groupOf.filter((_, index) => eligible.has(possible[index])),
  );
  const ready = possible
    .filter(
      (field, index) =>
        eligible.has(field) &&
        [...ancestors[index]].every((dependency) => {
          const group = groupOf[dependency];
          return group === groupOf[index] || !awaiting.has(group);
        }),
    )
    .sort(
      (a, b) =>
        a.template.order - b.template.order ||
        comparePosition(a.position, b.position),
    );
  return {
    field: ready[0],
    orderPeers: ready.length > 1 ? ready.map(({ path }) => path) : [],
  };
}
