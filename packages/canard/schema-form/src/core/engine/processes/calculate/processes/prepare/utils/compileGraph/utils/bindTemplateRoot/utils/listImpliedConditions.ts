import type { CompileUnit } from '../../../../../types/compileUnit';
import type { TemplateRequest } from '../../../../../types/templatePlace';
import { describeCondition } from './describeCondition';

/**
 * List the conditions that hold whenever the field that uses a template shows. Where a selection chooses among the
 * declarations of the field, it can show by another one, and nothing is implied.
 * @param unit - The unit that holds the field.
 * @param request - The field, and the position where it is a list.
 * @returns Each condition as `describeCondition` spells it for the root of the template. A row stands one step further in
 *   than its list, and what is below a property begins at the property.
 */
export function listImpliedConditions(
  { drafts, graph, selectionCandidates }: CompileUnit,
  { id, position }: TemplateRequest,
): ReadonlySet<string> {
  if (selectionCandidates?.has(graph.slot[id])) return new Set();
  const steps = position === undefined ? 0 : 1;
  return new Set(
    drafts[id].edge.contributions.flatMap(({ gates }) =>
      gates.map(({ host, ...gate }) =>
        describeCondition({
          ...gate,
          host: { ...host, climbSteps: host.climbSteps + steps },
        }),
      ),
    ),
  );
}
