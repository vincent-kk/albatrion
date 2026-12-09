import { hasOwnProperty } from '@winglet/common-utils/lib';

import { FormErrorCode } from '@/schema-form/errors';

import { comparePosition } from '../comparePosition';
import { same } from '../same';
import type { Kind, Value } from '../types';
import type { SchemaDeclaration } from './compiledTemplate';
import { inferKindEvidence } from './inferKindEvidence';
import type { ReferenceTarget, localReferences } from './localReferences';
import { readExplicitKinds } from './readExplicitKinds';
import { readShapeKinds } from './readShapeKinds';
import { staticConflict } from './staticConflict';

/**
 * Refuse incompatible fixed declarations and incompatible ungated shapes at a slot.
 * @param inputs - Slot authors before expansion into their in-field fragments.
 * @param declarations - Expanded declarations in the same slot.
 * @param resolve - Resolver for locally referenced declarations.
 * @throws JSONSchemaError identifying the conflicting authored contribution.
 */
export function assertStaticConflicts(
  inputs: readonly SchemaDeclaration[],
  declarations: readonly SchemaDeclaration[],
  resolve: ReturnType<typeof localReferences>,
): void {
  if (declarations.length < 2) return;
  const fixed = declarations
    .filter(
      ({ conditions, controlGroup, declarationOnly }) =>
        !conditions.length && !controlGroup && !declarationOnly,
    )
    .sort((left, right) => comparePosition(left.rank, right.rank));
  const firstFixed = fixed.find(
    ({ fragment, reference }) => !fragment && !reference,
  );
  const fixedKinds = firstFixed ? checkConjunction(fixed) : undefined;
  const discriminated = new Set(
    declarations.flatMap(({ conditions }) =>
      conditions.flatMap(({ kind, schemaPath }) =>
        kind === 'discriminator' ? [schemaPath] : [],
      ),
    ),
  );
  const inference = { readAuthoredKinds: true as const, checkConjunction };
  const anchor =
    fixedKinds ??
    (firstFixed &&
      inferKindEvidence(firstFixed, resolve, discriminated, inference));
  const fixedShape = anchor?.length ? readShapeKinds(anchor) : undefined;
  let previous: readonly Kind[] | undefined;
  for (const input of inputs) {
    if (input.controlGroup || input.admissionOnly || input.conditions.length)
      continue;
    if (!input.declarationOnly && firstFixed) continue;
    const kinds = inferKindEvidence(input, resolve, discriminated, inference);
    if (!input.declarationOnly || !kinds?.length) continue;
    const shape = readShapeKinds(kinds);
    const owner = fixedShape ?? previous;
    if (
      owner &&
      (shape.some((kind) => !owner.includes(kind)) ||
        (!fixedShape && owner.some((kind) => !shape.includes(kind))))
    )
      staticConflict(FormErrorCode.SharedNodeKindConflict, input.schemaPath);
    previous = shape;
  }
  let constant: Value;
  if (firstFixed)
    for (const { schema, schemaPath } of fixed) {
      if (!hasOwnProperty(schema, 'const') || schema.const === undefined)
        continue;
      if (constant !== undefined && !same(constant, schema.const))
        staticConflict(FormErrorCode.ConflictingConstValues, schemaPath);
      constant = schema.const;
    }
}

/**
 * Intersect the explicit kinds of a static conjunction.
 * @param parts - Conjuncts in declaration order.
 * @returns The allowed kinds if a conjunct declares any.
 */
function checkConjunction(
  parts: readonly ReferenceTarget[],
): readonly Kind[] | undefined {
  let allowed: readonly Kind[] | undefined;
  for (const { schema, schemaPath } of parts) {
    const kinds = readExplicitKinds(schema, schemaPath);
    if (!kinds) continue;
    const prior = allowed;
    allowed = prior
      ? [...new Set([...prior, ...kinds])].filter(
          (kind) => includesKind(prior, kind) && includesKind(kinds, kind),
        )
      : kinds;
    if (!allowed.length)
      staticConflict(FormErrorCode.AllOfTypeRedefinition, schemaPath);
  }
  return allowed;
}

/** Check whether an authored kind set covers the candidate kind. */
function includesKind(kinds: readonly Kind[], candidate: Kind): boolean {
  return (
    kinds.includes(candidate) ||
    (candidate === 'integer' && kinds.includes('number'))
  );
}
