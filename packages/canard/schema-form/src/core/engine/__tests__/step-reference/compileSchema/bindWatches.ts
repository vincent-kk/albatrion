import type { Template } from '../types';

/**
 * Subscribe potential derived declarations to their target's authored watches.
 * @param root - Template graph, which may share recursive nodes.
 * @param deferred - Templates whose children must not be traversed before demand.
 */
export function bindWatches(
  root: Template,
  deferred?: WeakSet<Template>,
): void {
  const visited = new Set<Template>();
  visit(root);

  /**
   * Bind all authored contributions at one template before walking its edges.
   * @param template - A field that may have base and overlay watch declarations.
   */
  function visit(template: Template): void {
    if (visited.has(template)) return;
    visited.add(template);
    const contributions = [
      template.base,
      ...(template.virtualMemberFacets?.values() ?? []),
      ...template.gates.flatMap(({ branches }) =>
        branches
          .flat()
          .flatMap(({ target, facets }) =>
            target === template ? [facets] : [],
          ),
      ),
    ];
    const watches = contributions.flatMap(({ watch }) => watch ?? []);
    if (watches.length > 0)
      for (const { derived } of contributions)
        if (derived)
          derived.expression.paths = [
            ...(derived.element
              ? [...derived.expression.paths, ...new Set(watches)]
              : new Set([...derived.expression.paths, ...watches])),
          ];
    if (deferred?.has(template)) return;
    for (const child of template.properties.values()) visit(child);
    for (const child of template.prefixItems ?? []) visit(child);
    if (template.items) visit(template.items);
  }
}
