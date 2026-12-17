import { JSONPointer as $, parseStandardPointer } from '@/schema-form/helpers/jsonPointer';

import {
  type Blueprint,
  type BlueprintSchema,
} from '../../../../../structures/blueprint';
import { createReferenceResolver } from '../../../../compile';
import type { ApplicationEdge } from './indexReferenceApplications';
import { followReference } from './collectReferenceChains/followReference';
import { visitSubschemas } from './collectReferenceChains/visitSubschemas';
import { isSchemaValue } from './isSchemaValue';
import { readDocumentReferenceGuards } from './readDocumentReferenceGuards';
import type { ReadingBase } from './routeIndex';
import { SCHEMA_STEPS } from './schemaSteps';
import { toRestKey } from './toRestKey';

/** One `$ref` occurrence of the authored document with the objects it leads to. */
export interface ReferenceOccurrence {
  /** Canonical pointer of the object holding the `$ref`. */
  readonly pointer: string;
  /** Whether the holder lies under an applicator the blueprint binds nothing for. */
  readonly isUnderUntracked: boolean;
  /** Key of the decoded segments of the written reference when it is `#`-rooted, else null. */
  readonly key: string | null;
  /** The target, then the target of the target while it holds a `$ref`; each object once. */
  readonly chain: readonly ReadingBase[];
}

/** A schema object waiting to be scanned: the object, its canonical pointer, whether it lies under an applicator the blueprint binds nothing for, and its ancestors on the way. */
type ScanEntry = [BlueprintSchema, string, boolean, ReadonlySet<object>];

/** Resolved schema-walk occurrences and the additional roots opened by the plain data read. */
interface ReferenceChains {
  /** Occurrences reached from the root and from the walked reference targets. */
  readonly occurrences: readonly ReferenceOccurrence[];
  /** Targets reached only by references whose holders the schema walk did not visit. */
  readonly safetyRoots: ReadonlySet<string>;
  /** Position and reference edges between schema objects visited by the walk. */
  readonly applicationEdges: readonly ApplicationEdge[];
  /** Visited objects by authored position, including repeated uses of the same object. */
  readonly objectsByPointer: ReadonlyMap<string, object>;
}

/**
 * Scan every schema object the validator can reach for its `$ref` occurrences, each resolved in
 * the resource it is written in by the analysis resolver, following targets that hold a `$ref`
 * again. The walk starts at the root through schema-bearing keywords, then walks the resolved
 * target of every occurrence found as a schema from its canonical pointer, wherever it sits (a
 * container that is not a keyword, a data position), to a fixed point. A position is scanned
 * once per answer to "under an applicator the blueprint binds nothing for", judged from where
 * the walk reached it, so an occurrence inside a target is judged at its place inside the target.
 * @param blueprint - Authored root document and its index when analysis prepared it.
 * @returns Walked occurrences and the plain read's additional open roots, or null when
 *   an unresolved or differently read reference, a dynamic reference or an unindexed
 *   resource scope makes the entire document open.
 */
export const collectReferenceChains = (
  blueprint: Blueprint,
): ReferenceChains | null => {
  const { schema: root, resourceIndex } = blueprint;
  const resolve = createReferenceResolver(root, resourceIndex);
  const occurrences: ReferenceOccurrence[] = [];
  const applicationEdges: ApplicationEdge[] = [];
  const objectsByPointer = new Map<string, object>();
  const scanned = new Map<string, boolean>();
  const pending: ScanEntry[] = [[root, $.Fragment, false, new Set()]];
  const targets: ScanEntry[] = [];
  for (
    let entry = pending.pop() ?? targets.pop();
    entry;
    entry = pending.pop() ?? targets.pop()
  ) {
    const [schema, pointer, isUnderUntracked, ancestors] = entry;
    if (
      typeof schema !== 'object' ||
      ancestors.has(schema) ||
      scanned.get(pointer) === true ||
      scanned.get(pointer) === isUnderUntracked
    )
      continue;
    scanned.set(pointer, isUnderUntracked);
    objectsByPointer.set(pointer, schema);
    const reference: unknown = schema.$ref;
    if (typeof reference === 'string') {
      const chain = followReference(reference, pointer, resolve);
      if (!chain) return null;
      const first = chain[0]?.schema;
      if (typeof first === 'object')
        applicationEdges.push({
          source: schema,
          target: first,
          inheritsBindings: false,
        });
      for (const link of chain)
        targets.push([link.schema, link.pointer, false, new Set()]);
      occurrences.push({
        pointer,
        isUnderUntracked,
        key: readReferenceKey(reference),
        chain,
      });
    }
    const lineage = new Set(ancestors).add(schema);
    const add = (child: unknown, path: string, keyword: string) => {
      if (!isSchemaValue(child)) return;
      const step = SCHEMA_STEPS.get(keyword);
      if (step && typeof child === 'object')
        applicationEdges.push({
          source: schema,
          target: child,
          inheritsBindings: !step.isTracked,
        });

      pending.push([
        child,
        path,
        isUnderUntracked || SCHEMA_STEPS.get(keyword)?.isTracked === false,
        lineage,
      ]);
    };
    visitSubschemas(schema, pointer, add);
  }
  const safetyRoots = readDocumentReferenceGuards(root, scanned, resolve);
  return (
    safetyRoots && {
      occurrences,
      safetyRoots,
      applicationEdges,
      objectsByPointer,
    }
  );
};

/**
 * Key a written reference by its decoded segments, as a validator writes it into a location.
 * @param reference - The `$ref` string as authored.
 * @returns The key, or null when the reference is not a `#`-rooted pointer.
 */
const readReferenceKey = (reference: string): string | null => {
  if (reference[0] !== $.Fragment) return null;
  try {
    return toRestKey(parseStandardPointer(reference));
  } catch {
    return null;
  }
};
