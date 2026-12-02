import type { Kind } from '../types';
import type { SchemaDeclaration } from './compiledTemplate';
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
 * @returns The fixed conjunction's kind evidence when it determines a kind.
 * @throws JSONSchemaError when the address has no kind or its evidence is invalid.
 */
export function assertKindEvidence(
  source: SchemaDeclaration,
  inputs: readonly SchemaDeclaration[],
  declarations: readonly SchemaDeclaration[],
  resolve: ReturnType<typeof localReferences>,
): readonly Kind[] | undefined {
  const fixed = declarations.filter(
    ({ controlGroup, conditions, declarationOnly }) =>
      !controlGroup && !conditions.length && !declarationOnly,
  );
  const firstFixed = fixed.find(
    ({ fragment, reference }) => !fragment && !reference,
  );
  if (firstFixed) {
    let explicit: Kind[] | undefined;
    for (const { schema, schemaPath } of fixed) {
      const kinds = readExplicitKinds(schema, schemaPath);
      if (!kinds?.length) continue;
      explicit =
        explicit?.flatMap((kind) => {
          if (
            kinds.includes(kind) ||
            (kind === 'integer' && kinds.includes('number'))
          )
            return [kind];
          return kind === 'number' && kinds.includes('integer')
            ? ['integer']
            : [];
        }) ?? kinds;
    }
    if (explicit) return explicit.length ? explicit : undefined;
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
    if (kinds?.length) return kinds;
  }
  let hasKind = false;
  for (const input of inputs) {
    if (input.controlGroup) continue;
    if (
      inferKindEvidence(input, resolve, discriminated, unusableLiteral)?.length
    )
      hasKind = true;
  }
  if (!hasKind) unknownKind(unusableLiteral.schemaPath ?? source.schemaPath);
  return undefined;
}
