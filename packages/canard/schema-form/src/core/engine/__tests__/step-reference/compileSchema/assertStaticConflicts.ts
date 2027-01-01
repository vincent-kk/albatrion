import { hasOwnProperty } from '@winglet/common-utils/lib';

import { FormErrorCode } from '@/schema-form/errors';

import { comparePosition } from '../comparePosition';
import { same } from '../same';
import type { Kind, Value } from '../types';
import type { SchemaDeclaration } from './compiledTemplate';
import { inferKindEvidence } from './inferKindEvidence';
import type { ReferenceTarget, localReferences } from './localReferences';
import { readExplicitKinds } from './readExplicitKinds';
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
  const inference: Parameters<typeof inferKindEvidence>[3] = {
    readAuthoredKinds: true,
    checkConjunction,
  };
  // The types inside a branch of the slot have to agree also where the slot states none.
  if (firstFixed && !fixedKinds)
    inferKindEvidence(firstFixed, resolve, discriminated, inference);
  // Branches that nothing chooses apply at the same time. Beside a type of the slot each has to share one, and without
  // a declaration of the slot all of them have to.
  let shared: readonly Kind[] | undefined;
  for (const input of inputs) {
    if (input.controlGroup || input.admissionOnly || input.conditions.length)
      continue;
    if (!input.declarationOnly && firstFixed) continue;
    const kinds = inferKindEvidence(input, resolve, discriminated, inference);
    if (
      !input.declarationOnly ||
      !kinds?.length ||
      inference.implied?.has(input.schemaPath) ||
      (firstFixed && !fixedKinds)
    )
      continue;
    if (!fixedKinds && kinds.every((kind) => kind === 'null')) continue;
    const prior = fixedKinds ?? shared;
    const left = prior ? shareKinds(prior, kinds) : kinds;
    if (!left.length)
      staticConflict(FormErrorCode.SharedNodeKindConflict, input.schemaPath);
    shared = left;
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
    allowed = prior ? shareKinds(prior, kinds) : kinds;
    if (!allowed.length)
      staticConflict(FormErrorCode.AllOfTypeRedefinition, schemaPath);
  }
  return allowed;
}

/** List the kinds that two sets both take. */
const shareKinds = (left: readonly Kind[], right: readonly Kind[]): Kind[] =>
  [...new Set([...left, ...right])].filter(
    (kind) => includesKind(left, kind) && includesKind(right, kind),
  );

/** Check whether an authored kind set covers the candidate kind. */
function includesKind(kinds: readonly Kind[], candidate: Kind): boolean {
  return (
    kinds.includes(candidate) ||
    (candidate === 'integer' && kinds.includes('number'))
  );
}
