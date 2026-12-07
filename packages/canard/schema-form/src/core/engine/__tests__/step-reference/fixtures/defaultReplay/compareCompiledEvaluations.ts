import { expect } from 'vitest';

/** One evaluation of an engine-compiled expression: its schema path, its occurrence's data path, and its arguments and result by value. */
type Evaluation = readonly [site: string, occurrence: string, args: string, result: string];

/**
 * Judge the evaluations of engine-compiled controls and conditions against the base, per occurrence: one schema path
 * evaluated at one data path (a template's item is its own occurrence). They run no authored code, and an admitted
 * reuse of an equal earlier evaluation lowers how many there are, so their count is internal work, not a contract
 * (MODEL.md, reuse under Derivation). Red: a tip evaluation whose occurrence and arguments the base never evaluated in
 * that step or an earlier one, a result that differs from the base's for the same occurrence and arguments, or an
 * occurrence the tip evaluates in a step whose last result there differs from the base's last result for it. An
 * occurrence the tip does not evaluate is judged by what it produces: the readings' flags (the view, solved and
 * outcome channels) and every node's public flags (compareDefaultReplay's public node flags channel).
 * @param tip - Per step, the current engine's evaluations in order
 * @param base - Per step, the frozen base's evaluations in order
 * @param scene - Diagnostic label
 */
export function compareCompiledEvaluations(
  tip: readonly (readonly Evaluation[])[],
  base: readonly (readonly Evaluation[])[],
  scene: string,
): void {
  const problems: string[] = [];
  const known = new Map<string, string>();
  const lastBase = new Map<string, string>();
  base.forEach((step, index) => {
    for (const [site, occurrence, args, result] of step) {
      known.set(`${site} at ${occurrence} ${args}`, result);
      lastBase.set(`${site} at ${occurrence}`, result);
    }
    const lastTip = new Map<string, string>();
    for (const [site, occurrence, args, result] of tip[index] ?? []) {
      const expected = known.get(`${site} at ${occurrence} ${args}`);
      if (expected === undefined) problems.push(`step ${index}: ${site} at ${occurrence} ${args} is never evaluated by the base`);
      else if (expected !== result) problems.push(`step ${index}: ${site} at ${occurrence} ${args} gives ${result}, the base ${expected}`);
      lastTip.set(`${site} at ${occurrence}`, result);
    }
    for (const [occurrence, result] of lastTip)
      if (lastBase.get(occurrence) !== result) problems.push(`step ${index}: ${occurrence} ends at ${result}, the base at ${lastBase.get(occurrence)}`);
  });
  if (tip.length !== base.length) problems.push(`steps: ${tip.length} against ${base.length}`);
  expect.soft(problems, `${scene} · compiled evaluations: equal results per occurrence, a subset of the base's`).toStrictEqual([]);
}
