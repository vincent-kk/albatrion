import { isArray, isPlainObject } from '@winglet/common-utils/filter';
import { setDataProperty } from '@winglet/common-utils/object';

import type {
  EdgeInput,
  StoredLayoutInput,
} from '../../../../../../../structures/contract/types/graphInput';

/**
 * Filter every possible derived address out of the raw guard view.
 * @param source - Candidate-owned source, before acceptance and output masking.
 * @param edges - Authored candidate layout at the current address.
 * @param storedLayouts - Source-only layouts continued from an opaque ancestor.
 * @returns The eligible raw value at this address.
 */
export function filterStoredGuardView(
  source: unknown,
  edges: readonly EdgeInput[],
  storedLayouts: readonly StoredLayoutInput[],
): unknown {
  const opaque = [
    ...storedLayouts,
    ...edges.flatMap(({ shape }) => shape.storedLayout?.() ?? []),
  ];
  if (
    opaque.some(({ derived }) => derived) ||
    edges.some(({ contributions }) =>
      contributions.some(({ derived }) => derived !== undefined),
    )
  )
    return undefined;
  if (edges.length === 0 && opaque.length === 0) return source;
  const layouts = edges.map((edge) => edge.layout());
  const child = (
    value: unknown,
    step: string | number,
    routes: readonly EdgeInput[],
  ) =>
    filterStoredGuardView(
      value,
      routes,
      opaque.flatMap((layout) => layout.descend(step) ?? []),
    );
  if (isArray(source))
    return source.map((value, index) =>
      child(
        value,
        index,
        layouts.flatMap(({ prefix, items }) => prefix[index] ?? items ?? []),
      ),
    );
  if (!isPlainObject(source)) return source;
  const routesByName = new Map<string | number, EdgeInput[]>();
  for (const { properties } of layouts)
    for (const edge of properties) {
      const routes = routesByName.get(edge.name) ?? [];
      routes.push(edge);
      routesByName.set(edge.name, routes);
    }
  const view: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(source)) {
    const part = child(value, name, routesByName.get(name) ?? []);
    if (part !== undefined) setDataProperty(view, name, part);
  }
  return view;
}
