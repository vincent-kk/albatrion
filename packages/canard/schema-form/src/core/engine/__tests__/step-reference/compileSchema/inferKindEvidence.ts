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

/**
 * Read kind evidence without applying a gate or using the mounted value.
 * @param source - Declaration whose constrained kind is being inferred.
 * @param resolve - Local reference resolver for nested alternatives.
 * @param discriminated - Alternatives excluded by discriminator gates.
 * @param unusableLiteral - First authored location of an unusable literal pool.
 * @param visiting - Fixed declarations on the current inference path.
 * @param isAlternative - Whether the source is an unconditional branch, whose structure and literals give no kind.
 * @returns Inferred kinds, no evidence, or an empty result for a cut recursive route.
 * @throws JSONSchemaError for a branch or literal that cannot establish its kind.
 */
export function inferKindEvidence(
  source: ReferenceTarget,
  resolve: ReturnType<typeof localReferences>,
  discriminated: ReadonlySet<string>,
  unusableLiteral: {
    schemaPath?: string;
    readAuthoredKinds?: true;
    checkConjunction?: (
      parts: readonly ReferenceTarget[],
    ) => readonly Kind[] | undefined;
  },
  visiting: readonly string[] = [],
  isAlternative = visiting.length > 0,
): readonly Kind[] | undefined {
  if (visiting.includes(source.schemaPath)) return [];
  const cycle = visiting.length ? { isFound: false } : undefined;
  const parts = kindConjunction(source, resolve, [], cycle);
  if (
    cycle?.isFound ||
    parts.some(({ schemaPath }) => visiting.includes(schemaPath))
  )
    return [];
  if (unusableLiteral.checkConjunction) {
    const explicit = unusableLiteral.checkConjunction(parts);
    if (explicit) return explicit;
  }
  for (const { schema, schemaPath } of parts) {
    const explicit = readExplicitKinds(schema, schemaPath);
    if (explicit) return explicit;
  }
  const stack = [...visiting, ...parts.map(({ schemaPath }) => schemaPath)];
  let inferred: Kind[] | undefined;
  for (const keyword of ['oneOf', 'anyOf']) {
    let hasBranch = false;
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
          unusableLiteral,
          stack,
        );
        if (options === undefined)
          return unusableLiteral.readAuthoredKinds
            ? undefined
            : unknownKind(path);
        for (const kind of options) kinds.add(kind);
      }
    }
    if (hasBranch)
      inferred = inferred ? intersect(inferred, kinds) : [...kinds];
  }
  if (inferred) {
    const required = inferred.filter((kind) => kind !== 'null');
    if (
      !inferred.length ||
      (required.length > 1 &&
        required.some((kind) => kind === 'object' || kind === 'array'))
    )
      return unusableLiteral.readAuthoredKinds
        ? undefined
        : unknownKind(source.schemaPath);
    return inferred;
  }
  if (isAlternative) {
    // The pieces that a condition chooses inside a branch are its evidence when it has none without one.
    const chosen = listChosenPieces(parts, resolve, discriminated).flatMap(
      (piece) =>
        inferKindEvidence(
          piece,
          resolve,
          discriminated,
          unusableLiteral,
          stack,
          false,
        ) ?? [],
    );
    return chosen.length ? [...new Set(chosen)] : undefined;
  }
  if (!isFormPlace(source.schemaPath)) {
    for (const { schema } of parts) {
      if (schema.items !== undefined || schema.prefixItems !== undefined)
        return ['array'];
      if (schema.properties !== undefined) return ['object'];
    }
  }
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
        unusableLiteral.schemaPath ??= schemaPath;
        return undefined;
      }
      literals.push(...schema.enum);
    }
  }
  if (!hasLiteral) return undefined;
  const kinds = readDeclarationTypes({ enum: literals });
  if (!kinds) unusableLiteral.schemaPath ??= source.schemaPath;
  return kinds;
}

/** Tell whether a location is the root or a piece of it in place, where a structure alone gives no kind. */
function isFormPlace(schemaPath: string): boolean {
  const segments = schemaPath.split('/').slice(1);
  while (segments.length) {
    const keyword = segments.shift()!;
    if (keyword === 'then' || keyword === 'else') continue;
    if (!['allOf', 'oneOf', 'anyOf'].includes(keyword)) return false;
    segments.shift();
  }
  return true;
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
