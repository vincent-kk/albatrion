import type { Declaration } from '../declarations';

/**
 * Recognize any branch with a default key at the supplied address.
 * @param rule - An equation in the current Solve.
 * @param path - Canonical pointer of the place whose default is selected.
 * @returns Whether the equation can select or suppress the default.
 */
export function selectsDefaultAt(rule: Declaration, path: string): boolean {
  return (
    rule.kind === 'gate' &&
    rule.branches.some((branch) =>
      branch.some(
        ({ field, facets }) =>
          field.path === path && facets.defaultOrder !== undefined,
      ),
    )
  );
}
