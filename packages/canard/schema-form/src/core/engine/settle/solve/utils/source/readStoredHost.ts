import { isArray } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import {
  type BlueprintChildEntry,
  type BlueprintNode,
  type StoredSourceAddress,
  getFeatureNodeIndex,
} from '../../../../blueprint';
import type { ModelValue } from '../../../types/modelData';
import type { SolveInput } from '../../../types/solve';
import type { FieldSource } from '../../../types/sourceState';
import { isPlainValueObject } from '../../../utils/readings/isPlainValueObject';
import { groupNamedStorageEntries } from '../../../utils/sources/groupNamedStorageEntries';
import { readStorageEntries } from '../../../utils/sources/readStorageEntries';
import type { ProjectedField } from '../../types/projectedField';

/** Object keys and positions have separate address spaces. */
type Address = string | number;

/** Name lookup scoped to the analyzed template, including any deferred edges. */
const namedRoutes = new WeakMap<
  BlueprintNode,
  ReadonlyMap<string, readonly BlueprintChildEntry[]>
>();

/**
 * Read the host's live candidate source before interpretation, using typed
 * schema edges to omit every possible derived target and its descendants.
 * @param input - Blueprint and source lookup for this Solve.
 * @param host - Current live host with its own candidate binding.
 * @returns The eligible stored value, including any installed array extent.
 */
export function readStoredHost(
  input: SolveInput,
  host: ProjectedField,
): ModelValue {
  const index = getFeatureNodeIndex(input.blueprint);
  let layouts = [input.blueprint.root];
  if (index.derivedNodes.has(input.blueprint.root.id)) return undefined;
  for (const part of host.source.path) {
    if (excludes(layouts, part)) return undefined;
    layouts =
      typeof part === 'number'
        ? readStorageEntries(layouts, part).map(({ node }) => node)
        : layouts.flatMap(
            (layout) =>
              readNamedRoutes(layout)
                .get(part)
                ?.map(({ node }) => node) ?? [],
          );
  }
  return read(layouts, host.source.value, host.source, host, input.sources);

  /**
   * Decide whether any authored layout excludes the typed child address.
   * @param layouts - Possible templates at the owning address.
   * @param part - A property name or array position.
   * @returns Whether the child is a derived target.
   */
  function excludes(layouts: readonly BlueprintNode[], part: Address): boolean {
    return layouts.some((template) => {
      const children = index.getDerivedChildren(template);
      return (
        children.has(part) ||
        (typeof part === 'number' &&
          part >= (template.prefixItems?.length ?? 0) &&
          children.has(null))
      );
    });
  }

  /**
   * Read a stored portion and its candidate-owned or opaque children.
   * @param layouts - All authored templates at this address.
   * @param value - Own value or one position of an opaque payload.
   * @param source - Candidate source when the address has its own slot.
   * @param projected - Any chosen projection of this address.
   * @param store - Source tree owned by the closest selected candidate.
   * @param opaqueAncestors - Authored shapes that have no projected child bindings.
   * @returns Stored data filtered at this address and below.
   */
  function read(
    layouts: readonly BlueprintNode[],
    value: ModelValue,
    source: FieldSource | undefined,
    projected: ProjectedField | undefined,
    store: SolveInput['sources'],
    opaqueAncestors: readonly StoredSourceAddress[] = [],
  ): ModelValue {
    store = projected?.candidateSources ?? store;
    if (layouts.length === 0) layouts = projected ? [projected.template] : [];
    const object =
      source?.object ?? (isPlainValueObject(value) ? value : undefined);
    const array = isArray(value) ? value : undefined;
    if (!object && !array && !source?.array) return value;
    if (
      !source?.rawContainer &&
      layouts.length === 0 &&
      opaqueAncestors.length === 0
    )
      return value;
    const opaque = [
      ...opaqueAncestors,
      ...layouts.flatMap(({ readOpaqueSourceLayout }) =>
        readOpaqueSourceLayout ? [readOpaqueSourceLayout()] : [],
      ),
    ];
    const projectedChildren = new Map<Address, ProjectedField>();
    if (source?.rawContainer) {
      for (const child of projected?.equationChildren ??
        projected?.children ??
        []) {
        const part = child.source.path.at(-1);
        if (
          part !== undefined &&
          child.template.kind !== 'virtual' &&
          child.source.parentSlot === source.slot &&
          (child.isLive || !projectedChildren.has(part))
        )
          projectedChildren.set(part, child);
      }
    }
    const childValue = (
      part: Address,
      fallback: ModelValue,
      templates: readonly BlueprintNode[],
    ) => {
      if (excludes(layouts, part)) return undefined;
      const opaqueChildren = opaque.flatMap((shape) => {
        const child = shape.child(part);
        return child ? [child] : [];
      });
      if (opaqueChildren.some(({ isDerived }) => isDerived)) return undefined;
      const projection = projectedChildren.get(part);
      const template = templates[0];
      const child =
        projection?.source ??
        (source?.rawContainer && template
          ? store.get(
              input.resolveSourceSlot(
                [...source.path, part],
                template.id,
                source.slot,
              ),
            )
          : undefined);
      return read(
        templates,
        child ? child.value : fallback,
        child,
        projection,
        store,
        opaqueChildren,
      );
    };
    if (object) {
      for (const layout of layouts) layout.materializeChildren?.();
      const named = groupNamedStorageEntries(layouts);
      const entries = new Map<string, ModelValue>();
      for (const [name, opaque] of Object.entries(object)) {
        const templates = named.get(name)?.map(({ node }) => node) ?? [];
        const eligible = childValue(name, opaque, templates);
        if (eligible !== undefined) entries.set(name, eligible);
      }
      if (source?.rawContainer === 'object')
        for (const [name, routes] of named) {
          if (hasOwnProperty(object, name) || routes[0].node.kind === 'virtual')
            continue;
          const eligible = childValue(
            name,
            undefined,
            routes.map(({ node }) => node),
          );
          if (eligible !== undefined) entries.set(name, eligible);
        }
      return Object.fromEntries(entries);
    }
    const extras = new Map(
      source?.array?.rawExtras.map(({ index, value }) => [index, value]),
    );
    return Array.from(
      { length: source?.array?.length ?? array?.length ?? 0 },
      (_, part) =>
        childValue(
          part,
          source?.array ? extras.get(part) : array?.[part],
          readStorageEntries(layouts, part).map(({ node }) => node),
        ),
    );
  }
}

/**
 * Reuse direct named bindings for the next read along a host's typed path.
 * @param template - One immutable authored layout.
 * @returns Named candidate edges indexed by the literal property key.
 */
function readNamedRoutes(template: BlueprintNode) {
  let routes = namedRoutes.get(template);
  if (!routes) {
    template.materializeChildren?.();
    routes = groupNamedStorageEntries([template]);
    namedRoutes.set(template, routes);
  }
  return routes;
}
