import { declarations } from '../../../__tests__/step-reference/declarations';
import type { Facets, Field } from '../../../__tests__/step-reference/types';

/**
 * Give inherited reference order keys their authored identities.
 * @param fields - Bound reference layout retaining active and latent rule templates
 * @returns Known authored declaration paths indexed by their reference ordinals
 */
export const indexReferenceDeclarations = (
  fields: Field[],
): Map<number, string> => {
  const paths = new Map<number, string>();
  for (const { template } of fields) {
    paths.set(template.order, template.schemaPath);
    readFacets(template.base, template.schemaPath);
    for (const gate of template.gates)
      for (const branch of gate.branches)
        for (const overlay of branch)
          readFacets(overlay.facets, overlay.target.schemaPath);
  }
  for (const rule of declarations(fields)) {
    const path =
      rule.kind === 'gate'
        ? rule.condition.schemaPath
        : rule.derived.expression.schemaPath;
    if (path !== undefined) paths.set(rule.order, path);
  }
  return paths;

  /** Index budget-bearing default and injection facets. */
  function readFacets(facets: Facets, target: string): void {
    if (facets.defaultOrder !== undefined)
      paths.set(facets.defaultOrder, target + '/default');
    for (const handler of facets.handlers ?? [])
      paths.set(handler.order, handler.schemaPath);
  }
};
