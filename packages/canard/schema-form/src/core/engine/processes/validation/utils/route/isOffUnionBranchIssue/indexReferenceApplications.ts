import type { SchemaFragment } from '../../../../../structures/blueprint';
import { isOpenPointer } from './isOpenPointer';
import type { ReadingBase } from './routeIndex';

/** A schema application inherited from a parent position or a reference holder. */
export interface ApplicationEdge {
  /** Parent or holder whose application can reach the target. */
  readonly source: object;
  /** Child schema or resolved reference target. */
  readonly target: object;
  /** Whether the edge also carries the source's own bound applications. */
  readonly inheritsBindings: boolean;
}

/** Schema graph and the pointers whose applications the keyword walk cannot explain. */
interface ApplicationGraph {
  /** Position and reference edges indexed by authored object identity. */
  readonly applicationEdges: readonly ApplicationEdge[];
  /** Authored positions, including each position of a shared object. */
  readonly objectsByPointer: ReadonlyMap<string, object>;
  /** References the document guard found outside the keyword walk. */
  readonly safetyRoots: ReadonlySet<string>;
}

/** An unbound application to propagate and the object whose bindings it counts, if known. */
type Application = readonly [schema: object, source: object | null];

/**
 * Index the objects whose bindings represent each reference target's applications.
 * @param fragments - Blueprint bindings, including inactive branch copies.
 * @param graph - Schema positions, resolved references and openings of unknown provenance.
 * @param bases - Authored bases a routing reading can use.
 * @returns The target's own binding source and inherited application sources, by target identity.
 */
export const indexReferenceApplications = (
  fragments: readonly SchemaFragment[],
  graph: ApplicationGraph,
  bases: readonly ReadingBase[],
): ReadonlyMap<object, ReadonlySet<object | null>> => {
  const bound = new Set<object>();
  for (const { schema } of fragments)
    if (typeof schema === 'object') bound.add(schema);

  const outgoing = new Map<object, Set<object>>();
  const unbound = new Map<object, Set<object | null>>();
  const pending: Application[] = [];
  const addApplication = (schema: object, source: object | null) => {
    let sources = unbound.get(schema);
    if (!sources) unbound.set(schema, (sources = new Set()));
    if (sources.has(source)) return;
    sources.add(source);
    pending.push([schema, source]);
  };
  for (const { source, target, inheritsBindings } of graph.applicationEdges) {
    let targets = outgoing.get(source);
    if (!targets) outgoing.set(source, (targets = new Set()));
    targets.add(target);
    if (inheritsBindings && bound.has(source)) addApplication(target, source);
  }
  for (const [pointer, schema] of graph.objectsByPointer)
    if (isOpenPointer(graph.safetyRoots, pointer)) addApplication(schema, null);

  for (let entry = pending.pop(); entry; entry = pending.pop()) {
    const [schema, source] = entry;
    for (const target of outgoing.get(schema) ?? [])
      addApplication(target, source);
  }

  const applications = new Map<object, ReadonlySet<object | null>>();
  for (const { schema, isRootWithoutReference } of bases) {
    if (
      isRootWithoutReference ||
      typeof schema !== 'object' ||
      applications.has(schema)
    )
      continue;
    const sources = unbound.get(schema) ?? new Set();
    if (bound.has(schema)) sources.add(schema);
    applications.set(schema, sources);
  }
  return applications;
};
