import { expect } from 'vitest';

/** One evaluation of an engine-compiled expression: its schema path, and its arguments and result by value. */
type Evaluation = readonly [site: string, args: string, result: string];

/**
 * Judge the evaluations of engine-compiled controls and conditions against the base. They run no authored code, and
 * an admitted reuse of an equal earlier evaluation lowers how many there are, so their count is internal work, not a
 * contract (MODEL.md, reuse under Derivation). Red: a tip evaluation whose site and arguments the base never
 * evaluated in that step or an earlier one, a result that differs from the base's for the same site and arguments,
 * or a site whose last result in a step differs from the base's last result for that site.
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
    for (const [site, args, result] of step) {
      known.set(`${site} ${args}`, result);
      lastBase.set(site, result);
    }
    const lastTip = new Map<string, string>();
    for (const [site, args, result] of tip[index] ?? []) {
      const expected = known.get(`${site} ${args}`);
      if (expected === undefined) problems.push(`step ${index}: ${site} ${args} is never evaluated by the base`);
      else if (expected !== result) problems.push(`step ${index}: ${site} ${args} gives ${result}, the base ${expected}`);
      lastTip.set(site, result);
    }
    for (const [site, result] of lastTip)
      if (lastBase.get(site) !== result) problems.push(`step ${index}: ${site} ends at ${result}, the base at ${lastBase.get(site)}`);
  });
  if (tip.length !== base.length) problems.push(`steps: ${tip.length} against ${base.length}`);
  expect.soft(problems, `${scene} · compiled evaluations: equal results, a subset of the base's`).toStrictEqual([]);
}
