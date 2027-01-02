import type { SchemaDeclaration } from './compiledTemplate';
import { inferChosenKinds } from './inferChosenKinds';
import { inferKindEvidence } from './inferKindEvidence';
import type { localReferences } from './localReferences';
import { readExplicitKinds } from './readExplicitKinds';
import { unknownKind } from './unknownKind';

/**
 * Admit the slot from its fixed conjunction, or infer from its authors.
 * @param source - First authoring declaration, used to report a missing kind.
 * @param inputs - Slot declarations before expansion into in-field fragments.
 * @param declarations - Expanded contributions carrying their gates and roles.
 * @param resolve - Local reference resolver shared with the rest of compilation.
 * @throws JSONSchemaError when the address has no kind or its evidence is invalid.
 */
export function assertKindEvidence(
  source: SchemaDeclaration,
  inputs: readonly SchemaDeclaration[],
  declarations: readonly SchemaDeclaration[],
  resolve: ReturnType<typeof localReferences>,
): void {
  const fixed = declarations.filter(
    ({ controlGroup, conditions, declarationOnly }) =>
      !controlGroup && !conditions.length && !declarationOnly,
  );
  const firstFixed = fixed.find(
    ({ fragment, reference }) => !fragment && !reference,
  );
  if (firstFixed) {
    let hasExplicitKind = false;
    for (const { schema, schemaPath } of fixed)
      if (readExplicitKinds(schema, schemaPath)?.length) hasExplicitKind = true;
    if (hasExplicitKind) return;
  }
  const discriminated = new Set(
    declarations.flatMap(({ conditions }) =>
      conditions
        .filter(({ kind }) => kind === 'discriminator')
        .map(({ schemaPath }) => schemaPath),
    ),
  );
  const unusableLiteral: { schemaPath?: string } = {};
  for (const declaration of fixed) {
    if (declaration.fragment || declaration.reference) continue;
    const kinds = inferKindEvidence(
      declaration,
      resolve,
      discriminated,
      unusableLiteral,
    );
    if (kinds?.length) return;
  }
  let hasKind = false;
  for (const input of inputs) {
    if (input.controlGroup) continue;
    if (
      inferKindEvidence(input, resolve, discriminated, unusableLiteral)
        ?.length ||
      inferChosenKinds(input, resolve, discriminated, unusableLiteral).length
    )
      hasKind = true;
  }
  if (!hasKind) unknownKind(unusableLiteral.schemaPath ?? source.schemaPath);
}
