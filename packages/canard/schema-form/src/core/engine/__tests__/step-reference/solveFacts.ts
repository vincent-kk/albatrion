import type { components } from './components';
import type { Equation } from './equations';
import { keptSource } from './keptSource';
import { same } from './same';
import type { Solved } from './solve';
import type { Influence, TraceEvent } from './traceTypes';
import type { Value } from './types';

/**
 * Read observable causes from the declarations and registers of a completed Solve.
 * @param rules - Concrete declarations in authored order.
 * @param graph - Components the solver used.
 * @param swept - Ordinals of declarations actually swept.
 * @param solved - Final projection and contributing gate registers.
 * @returns Facts about the actual state-type effects.
 */
export function solveFacts(
  rules: Equation[],
  graph: ReturnType<typeof components>['graph'],
  swept: readonly number[],
  solved: Solved,
): Extract<TraceEvent, { kind: 'solve' }> {
  const loopPaths = graph
    .filter(({ isLoop }) => isLoop)
    .flatMap(({ members }) =>
      members.flatMap((index) => rules[index].changes.map(({ path }) => path)),
    );
  const sweptLoopPaths = swept.flatMap((index) =>
    rules[index].changes.map(({ path }) => path),
  );
  const pathBySlot = new Map(
    rules.flatMap((rule) => [
      [rule.field.slot.id, rule.field.path] satisfies [number, string],
      ...rule.changes.map(({ slot, path }): [number, string] => [
        slot.id,
        path,
      ]),
    ]),
  );
  const filledByFormula: string[] = [];
  const conflictingGates = new Set<string>();
  const contributions = new Map<number, Map<string, Value>>();
  const influences: Influence[] = [];
  const gateInfluences: Influence[] = [];

  for (const [index, rule] of rules.entries()) {
    const { field } = rule;
    if (rule.kind === 'derived') {
      const computed = solved.projection.computed.get(field.slot.id);
      if (computed?.key.declaration !== rule.order) continue;
      if (computed.isFormula && keptSource(field.slot, true) === undefined)
        filledByFormula.push(field.path);
      for (const from of rule.reads) influences.push({ from, to: field.path });
      continue;
    }
    if (rule.kind === 'flag') continue;
    if (solved.effects.gates.has(index))
      for (const { path } of rule.changes)
        for (const from of rule.reads) gateInfluences.push({ from, to: path });
    for (const { instance, facets, isLive } of solved.effects.gates.get(
      index,
    ) ?? []) {
      const path =
        pathBySlot.get(instance) ??
        rule.branches.flat().find((patch) => patch.field.slot.id === instance)
          ?.field.path;
      if (path === undefined) continue;
      for (const from of rule.reads) influences.push({ from, to: path });
      let selected = contributions.get(instance);
      if (!selected) contributions.set(instance, (selected = new Map()));
      for (const [key, value] of Object.entries({ ...facets, isLive })) {
        if (
          key === 'handlers' ||
          key === 'flags' ||
          key === 'defaultOrder' ||
          key === 'defaultPath' ||
          key === 'schema' ||
          key === 'watch' ||
          value === undefined
        )
          continue;
        if (selected.has(key) && !same(selected.get(key), value))
          conflictingGates.add(path);
        selected.set(key, value);
      }
    }
  }
  return {
    kind: 'solve',
    loopPaths,
    sweptLoopPaths,
    filledByFormula,
    conflictingGates: [...conflictingGates],
    influences,
    gateInfluences,
  };
}
