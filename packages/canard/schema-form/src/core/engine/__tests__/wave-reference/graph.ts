/** Transcribes `models/Wave/StepWave/Form/Structure`: which declarations apply at each address. */
import {
  type Address,
  type Raw,
  type Step,
  compareLists,
  isObject,
  keyOf,
  positionsOf,
  readAt,
  startsWith,
} from './algebra';

/** One use of a declaration: its schema address and its precedence at the occurrence. */
export interface Site {
  readonly pointer: string;
  readonly rank: readonly number[];
}
/** The declarations selected at one field. */
export interface LayoutField {
  readonly path: Address;
  readonly sites: readonly Site[];
}
/** The selected fields in preorder. */
export type Layout = ReadonlyMap<string, LayoutField>;

/** A compiled schema. Guards sample the published root. */
export interface Graph {
  readonly roots: readonly Site[];
  readonly properties: (site: Site) => readonly (readonly [string, Site])[];
  readonly items: (site: Site, index: number) => readonly Site[];
  /** Same-address declarations selected by the current reading. */
  readonly expand: (output: Raw, path: Address, site: Site) => readonly Site[];
  /** Whether the edge to this declaration admits the field. */
  readonly enabled: (output: Raw, path: Address, site: Site) => boolean;
  /** Same-address declarations that need no guard. */
  readonly fixed: (site: Site) => readonly Site[];
  /** The declarations admitted without reading a guard, or `undefined` when a guard decides the edge. */
  readonly unguarded: (site: Site) => readonly Site[] | undefined;
}

/** Order declarations by rank; equal ranks keep their collection order. */
const arrange = (sites: readonly Site[]): readonly Site[] =>
  [...sites].sort((left, right) => compareLists(left.rank, right.rank));

/** Name the declared children, first by rank. */
export const namesOf = (graph: Graph, sites: readonly Site[]): string[] => [
  ...new Set(
    sites
      .flatMap(graph.properties)
      .sort((left, right) => compareLists(left[1].rank, right[1].rank))
      .map(([name]) => name),
  ),
];
/** Follow one child edge from every owner. */
export const targetsOf = (
  graph: Graph,
  sites: readonly Site[],
  step: Step,
): readonly Site[] =>
  typeof step === 'number'
    ? sites.flatMap((site) => graph.items(site, step))
    : sites
        .flatMap(graph.properties)
        .filter(([name]) => name === step)
        .map(([, site]) => site);
/** Follow one child edge using only unconditional declarations. */
export const fixedTargetsOf = (
  graph: Graph,
  sites: readonly Site[],
  step: Step,
): readonly Site[] =>
  arrange(targetsOf(graph, sites, step).flatMap(graph.fixed));
/** The declarations known at a path before any guard is read. */
export const initialSitesAt = (graph: Graph, path: Address): readonly Site[] =>
  path.reduce<readonly Site[]>(
    (sites, step) => fixedTargetsOf(graph, sites, step),
    arrange(graph.roots.flatMap(graph.fixed)),
  );

/** Every applied edge must admit the field; then its fragments contribute. */
const select = (
  graph: Graph,
  output: Raw,
  path: Address,
  sites: readonly Site[],
): readonly Site[] =>
  sites.every((site) => graph.enabled(output, path, site))
    ? arrange(sites.flatMap((site) => graph.expand(output, path, site)))
    : [];

/**
 * Expand the fields of one reading.
 * @param graph - Compiled schema.
 * @param tree - Local reading that admits children and fixes array lengths.
 * @param output - Published reading that guards sample.
 * @param fuel - Most fields to visit.
 * @returns The layout, or `undefined` when the fuel runs out.
 */
export function expandLayout(
  graph: Graph,
  tree: Raw,
  output: Raw,
  fuel: number,
): Layout | undefined {
  const layout = new Map<string, LayoutField>();
  let isExhausted = false;
  const visit = (path: Address, sites: readonly Site[]): void => {
    if (isExhausted || layout.size >= fuel) {
      isExhausted = true;
      return;
    }
    layout.set(keyOf(path), { path, sites });
    const value = readAt(tree, path);
    const admit = (step: Step): void => {
      const childPath = [...path, step];
      const selected = select(
        graph,
        output,
        childPath,
        targetsOf(graph, sites, step),
      );
      if (selected.length > 0) visit(childPath, selected);
    };
    if (value === undefined || isObject(value))
      for (const name of namesOf(graph, sites)) admit(name);
    positionsOf(value).forEach((_, index) => admit(index));
  };
  visit([], select(graph, output, [], graph.roots));
  return isExhausted ? undefined : layout;
}

/**
 * Add the supplied paths of new rows that no guard decides, so that the first reading of an input sees them.
 * @param graph - Compiled schema.
 * @param layout - Layout before the input.
 * @param array - Address of a live array.
 * @param length - Rows the array had; earlier positions keep their old layout.
 * @param items - Rows after the input; a row without a value adds nothing.
 * @returns A layout for that reading alone.
 */
export function openRows(
  graph: Graph,
  layout: Layout,
  array: Address,
  length: number,
  items: readonly Raw[],
): Layout {
  const opened = new Map(layout);
  const visit = (path: Address, sites: readonly Site[], value: Raw): void => {
    const admitted = sites.map(graph.unguarded);
    if (admitted.includes(undefined)) return;
    const selected = arrange(admitted.flatMap((list) => list!));
    if (selected.length === 0) return;
    opened.set(keyOf(path), { path, sites: selected });
    const follow = (step: Step, child: Raw): void =>
      visit([...path, step], targetsOf(graph, selected, step), child);
    if (isObject(value))
      for (const [name, child] of Object.entries(value)) follow(name, child);
    positionsOf(value).forEach((child, index) => follow(index, child));
  };
  const owners = sitesAt(layout, array) ?? [];
  items.forEach((item, index) => {
    if (index >= length && item !== undefined)
      visit([...array, index], targetsOf(graph, owners, index), item);
  });
  return opened;
}

/**
 * Add the paths a shifted row had live, so that the first reading sees it at its new position.
 * @param graph - Compiled schema.
 * @param layout - Layout before the input.
 * @param array - Address of a live array.
 * @param from - Position the row had.
 * @param to - Position it moves to, beyond the previous length.
 * @returns A layout for that reading alone; a path that a guard decides at the new position stays closed.
 */
export function openShiftedRow(
  graph: Graph,
  layout: Layout,
  array: Address,
  from: number,
  to: number,
): Layout {
  const opened = new Map(layout);
  const owners = sitesAt(layout, array) ?? [];
  for (const { path } of layout.values()) {
    if (!startsWith(path, [...array, from])) continue;
    const route = [to, ...path.slice(array.length + 1)];
    const sites = route.reduce<readonly Site[]>((current, step) => {
      const admitted = targetsOf(graph, current, step).map(graph.unguarded);
      return admitted.includes(undefined)
        ? []
        : arrange(admitted.flatMap((list) => list!));
    }, owners);
    const target = [...array, ...route];
    if (sites.length > 0) opened.set(keyOf(target), { path: target, sites });
  }
  return opened;
}

/** Compare layouts, including order and the applied declarations. */
export function isSameLayout(left: Layout, right: Layout): boolean {
  if (left.size !== right.size) return false;
  const others = right.entries();
  for (const [key, { sites }] of left) {
    const [otherKey, other] = others.next().value as [string, LayoutField];
    const isSame =
      key === otherKey &&
      sites.length === other.sites.length &&
      sites.every(
        (site, index) =>
          site.pointer === other.sites[index]!.pointer &&
          compareLists(site.rank, other.sites[index]!.rank) === 0,
      );
    if (!isSame) return false;
  }
  return true;
}
/** The longest path plus one. */
export const depthOf = (layout: Layout): number =>
  Math.max(0, ...[...layout.values()].map(({ path }) => path.length + 1));
/** The declarations at an address, or `undefined` where no field is live. */
export const sitesAt = (
  layout: Layout,
  path: Address,
): readonly Site[] | undefined => layout.get(keyOf(path))?.sites;
/** Tell whether an address is a live field. */
export const isLive = (layout: Layout, path: Address): boolean =>
  layout.has(keyOf(path));
