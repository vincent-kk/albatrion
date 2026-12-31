import { hasOwnProperty } from '@winglet/common-utils/lib';

import { append } from '../append';
import { isRecord } from '../isRecord';
import type { Kind } from '../types';
import { kindConjunction } from './kindConjunction';
import { listChosenPieces } from './listChosenPieces';
import type { ReferenceTarget, localReferences } from './localReferences';
import { readDeclarationTypes } from './readDeclarationTypes';
import { readExplicitKinds } from './readExplicitKinds';
import { unknownKind } from './unknownKind';

/** What an inference is told, and what it finds beside the kinds. */
interface InferenceNotes {
  /** First authored location of an unusable literal pool. */
  schemaPath?: string;
  /** Tells to give no evidence where the kinds cannot be used, instead of an error. */
  readAuthoredKinds?: true;
  /** Reads the types that a fixed conjunction states. */
  checkConjunction?: (
    parts: readonly ReferenceTarget[],
  ) => readonly Kind[] | undefined;
  /** The locations whose kinds no `type` states. They choose the node and restrict no value. */
  implied?: Set<string>;
}

/**
 * Read kind evidence without applying a gate or using the mounted value.
 * @param source - Declaration whose constrained kind is being inferred.
 * @param resolve - Local reference resolver for nested alternatives.
 * @param discriminated - Alternatives excluded by discriminator gates.
 * @param notes - Gains the locations whose kinds are only implied.
 * @param visiting - Fixed declarations on the current inference path.
 * @returns Inferred kinds, no evidence, or an empty result for a cut recursive route.
 * @throws JSONSchemaError where stated types mix a container with another kind, or have nothing in common.
 */
export function inferKindEvidence(
  source: ReferenceTarget,
  resolve: ReturnType<typeof localReferences>,
  discriminated: ReadonlySet<string>,
  notes: InferenceNotes,
  visiting: readonly string[] = [],
): readonly Kind[] | undefined {
  if (visiting.includes(source.schemaPath)) return [];
  const cycle = visiting.length ? { isFound: false } : undefined;
  const parts = kindConjunction(source, resolve, [], cycle);
  if (
    cycle?.isFound ||
    parts.some(({ schemaPath }) => visiting.includes(schemaPath))
  )
    return [];
  if (notes.checkConjunction) {
    const explicit = notes.checkConjunction(parts);
    if (explicit) return explicit;
  }
  for (const { schema, schemaPath } of parts) {
    const explicit = readExplicitKinds(schema, schemaPath);
    if (explicit) return explicit;
  }
  const stack = [...visiting, ...parts.map(({ schemaPath }) => schemaPath)];
  let stated: Kind[] | undefined;
  let offered: Kind[] | undefined;
  for (const keyword of ['oneOf', 'anyOf']) {
    let hasBranch = false;
    let isRestricting = true;
    const kinds = new Set<Kind>();
    for (const part of parts) {
      const alternatives = part.schema[keyword];
      if (!Array.isArray(alternatives)) continue;
      for (const [index, alternative] of alternatives.entries()) {
        const path = append(append(part.schemaPath, keyword), String(index));
        const schema = isRecord(alternative) ? alternative : {};
        if (
          discriminated.has(path) ||
          (isRecord(schema.controls) && schema.controls.active !== undefined)
        )
          continue;
        hasBranch = true;
        const options = inferKindEvidence(
          { schema, schemaPath: path },
          resolve,
          discriminated,
          notes,
          stack,
        );
        // One branch that takes any value makes the keyword take any.
        if (!options || notes.implied?.has(path)) isRestricting = false;
        for (const kind of options ?? []) kinds.add(kind);
      }
    }
    if (!hasBranch || (!isRestricting && !kinds.size)) continue;
    if (isRestricting) stated = stated ? intersect(stated, kinds) : [...kinds];
    else offered = [...new Set([...(offered ?? []), ...kinds])];
  }
  if (stated) {
    const required = stated.filter((kind) => kind !== 'null');
    if (!stated.length || (required.length > 1 && required.some(isContainer)))
      return notes.readAuthoredKinds
        ? undefined
        : unknownKind(source.schemaPath);
    return stated;
  }
  const structure = readStructure(parts);
  const others = (offered ?? []).filter(
    (kind) => isContainer(kind) && !structure.includes(kind),
  );
  const implied =
    structure.length && !others.length
      ? structure
      : (offered ??
        readLiterals(source, parts, notes) ??
        // The pieces that a condition chooses inside a branch are its evidence when it has none without one.
        (visiting.length
          ? listChosenPieces(parts, resolve, discriminated).flatMap(
              (piece) =>
                inferKindEvidence(piece, resolve, discriminated, notes, stack) ??
                [],
            )
          : []));
  if (!implied.length) return undefined;
  (notes.implied ??= new Set()).add(source.schemaPath);
  return [...new Set(implied)];
}

const isContainer = (kind: Kind): boolean =>
  kind === 'object' || kind === 'array';

/** Read the containers whose children a conjunction writes. */
function readStructure(parts: readonly ReferenceTarget[]): Kind[] {
  const first = parts.find(
    ({ schema }) =>
      schema.properties !== undefined ||
      schema.items !== undefined ||
      schema.prefixItems !== undefined,
  )?.schema;
  if (!first) return [];
  const hasRows = first.items !== undefined || first.prefixItems !== undefined;
  return [
    ...(first.properties === undefined ? [] : (['object'] as const)),
    ...(hasRows ? (['array'] as const) : []),
  ];
}

/** Read the kinds of the values that `const` and `enum` list, undefined without any or where they are of several. */
function readLiterals(
  source: ReferenceTarget,
  parts: readonly ReferenceTarget[],
  notes: InferenceNotes,
): readonly Kind[] | undefined {
  const literals: unknown[] = [];
  let hasLiteral = false;
  for (const { schema, schemaPath } of parts) {
    if (hasOwnProperty(schema, 'const')) {
      hasLiteral = true;
      literals.push(schema.const);
    }
    if (hasOwnProperty(schema, 'enum')) {
      hasLiteral = true;
      if (!Array.isArray(schema.enum)) {
        notes.schemaPath ??= schemaPath;
        return undefined;
      }
      literals.push(...schema.enum);
    }
  }
  if (!hasLiteral) return undefined;
  const kinds = readDeclarationTypes({ enum: literals });
  if (!kinds) notes.schemaPath ??= source.schemaPath;
  return kinds;
}

/** Intersect branch evidence with integer as a subset of number. */
function intersect(left: readonly Kind[], right: ReadonlySet<Kind>): Kind[] {
  return left.flatMap((kind) =>
    right.has(kind) || (kind === 'integer' && right.has('number'))
      ? [kind]
      : kind === 'number' && right.has('integer')
        ? ['integer']
        : [],
  );
}
