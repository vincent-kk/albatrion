import type { Declaration } from '../declarations';

/**
 * Check whether evaluating an admission can omit all intermediate projections.
 * @param rule - A declaration in a layout whose ancestors cannot become opaque.
 * @returns Whether it reads no solved outputs and preserves strategy and kinds.
 */
export function isConstantAdmission(
  rule: Declaration,
): rule is Extract<Declaration, { kind: 'gate' }> {
  return (
    rule.kind === 'gate' &&
    rule.reads.length === 0 &&
    rule.branches.every((branch) =>
      branch.every(
        ({ active, facets, field }) =>
          !active?.paths.length &&
          !facets.strategyStatement &&
          (!facets.types ||
            (facets.types.length === 1 &&
              field.template.staticNodeTypes?.length === 1 &&
              facets.types[0] === field.template.staticNodeTypes[0])),
      ),
    )
  );
}
