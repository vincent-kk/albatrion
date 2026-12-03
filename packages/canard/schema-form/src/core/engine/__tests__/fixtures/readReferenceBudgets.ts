import { indexReferenceDeclarations } from '../../settle/__tests__/fixtures/indexReferenceDeclarations';
import { listFields } from '../step-reference/listFields';
import type { Result, Template } from '../step-reference/types';

/**
 * Read budget outcomes with addresses from the independent reference declarations.
 * @param result - Reference settlement, or whole batch with ordered member reports.
 * @param template - Independently compiled form template, needed for ordinals without an address.
 * @returns Each phase and its ordered participant coordinates.
 */
export function readReferenceBudgets(result: Result, template?: Template) {
  const budgets = result.errors ?? (result.error ? [result.error] : []);
  if (!budgets.length) return [];
  const declarations =
    template &&
    indexReferenceDeclarations(listFields(template, result.state.sources));
  return budgets.map(({ kind, members }) => ({
    phase: kind,
    members: members.map(({ path, schemaPath, declaration, origin }) => {
      const authoredPath = schemaPath ?? declarations?.get(declaration);
      if (authoredPath === undefined)
        throw new Error(
          'Missing reference budget declaration ' + declaration + ' at ' + path,
        );
      return {
        path,
        schemaPath: authoredPath,
        ...(origin !== undefined && { origin }),
      };
    }),
  }));
}
