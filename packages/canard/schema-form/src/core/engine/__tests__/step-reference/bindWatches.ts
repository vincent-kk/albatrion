import type { Facets, Template } from './types';

/**
 * Subscribe every potential derived declaration to its target's authored watches.
 * @param template - The compiled form with all base and fragment settings bound.
 * @param overlays - Facets contributed to this target by its parent's gates.
 */
export function bindWatches(
  template: Template,
  overlays: Facets[] = [],
  visited = new Set<Template>(),
): void {
  if (visited.has(template)) return;
  visited.add(template);
  const ownOverlays = template.gates.flatMap(({ branches }) => branches.flat()).filter(({ target }) => target === template).map(({ facets }) => facets);
  const contributions = [template.base, ...overlays, ...ownOverlays];
  const watches = contributions.flatMap(({ watch }) => watch ?? []);
  if (watches.length > 0)
    for (const { derived } of contributions)
      if (derived)
        derived.expression.paths = [
          ...new Set([...derived.expression.paths, ...watches]),
        ];
  const patches = template.gates.flatMap(({ branches }) => branches.flat());
  const children = [...template.properties.values(), ...(template.prefixItems ?? [])];
  if (template.items) children.push(template.items);
  for (const child of children)
    bindWatches(
      child,
      patches.filter(({ target }) => child === target).map(({ facets }) => facets),
      visited,
    );
}
