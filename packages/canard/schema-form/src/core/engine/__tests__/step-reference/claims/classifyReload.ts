import { keptSource } from '../keptSource';
import { readInput } from '../readInput';
import { restoreUnionSources } from '../restoreUnionSources';
import { same } from '../same';
import { step } from '../step';
import type { TraceEvent } from '../traceTypes';
import type { Result, Schema, Template } from '../types';
import { fillChangesProjection } from './fillChangesProjection';
import { freshCauses } from './freshCauses';
import { outputDifferences } from './outputDifferences';
import { overlaps } from './overlaps';
import { savedSourceDifferences } from './savedSourceDifferences';
import { withHiddenSources } from './withHiddenSources';

/**
 * Check the raw source invariant independently of the permitted output changes.
 * @param schema - Same authored form used by the original operation and reload.
 * @param template - Compiled field structure for the counterfactual replays.
 * @param original - Commit supplying the saved output.
 * @param reload - Fresh load of the saved output.
 * @param trace - Actual reactions and Solve dependencies in that fresh load.
 * @returns Source violations, explained output differences, and whether all saved fields remain live.
 */
export function classifyReload(
  schema: Schema,
  template: Template,
  original: Result,
  reload: Result,
  trace: readonly TraceEvent[],
) {
  const output = original.readings.get('')?.output;
  const source = savedSourceDifferences(
    output,
    keptSource(reload.state.sources, true),
  );
  const eligibleC9 = [...original.readings.values()].every(
    ({ isLive, value }) => !isLive || value !== undefined,
  );
  const differences = outputDifferences(
    output,
    reload.readings.get('')?.output,
  );
  if (differences.length === 0) return { source, fresh: [], eligibleC9 };
  const hidden = withHiddenSources(template, original);
  const remaining =
    hidden === undefined
      ? differences
      : outputDifferences(
          output,
          step(schema, undefined, {
            kind: 'load',
            value: hidden,
            context: original.state.context,
          }).readings.get('')?.output,
        );
  const union = restoreUnionSources(
    template,
    original,
    ({ keptSource, output, accepts }) =>
      output !== undefined &&
      !same(keptSource, output) &&
      same(readInput(keptSource, accepts), output),
  );
  const unionRemaining = union.hasRestored
    ? outputDifferences(
        output,
        step(schema, undefined, {
          kind: 'load',
          value: union.value,
          context: original.state.context,
        }).readings.get('')?.output,
      )
    : differences;
  const evidence = freshCauses(original, template, trace);
  const fills = [...new Set(evidence.map(({ path }) => path))];
  const fresh = differences.map((difference) => {
    const { path } = difference;
    const causes: string[] = evidence
      .filter((value) => value.path === path)
      .map(({ cause }) => cause);
    if (!remaining.some((item) => overlaps(path, item.path)))
      causes.unshift('hidden source');
    if (!unionRemaining.some((item) => overlaps(path, item.path)))
      causes.push('stored union source not carried by the load');
    if (
      difference.original !== undefined &&
      !source.some((item) => overlaps(path, item.path)) &&
      fillChangesProjection(path, fills, original, reload, trace)
    )
      causes.push('projection fed by a fill');
    return { ...difference, causes: [...new Set(causes)] };
  });
  return { source, fresh, eligibleC9 };
}
