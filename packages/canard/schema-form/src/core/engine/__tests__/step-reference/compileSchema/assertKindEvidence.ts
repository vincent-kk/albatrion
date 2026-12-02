import type { SchemaDeclaration } from './compiledTemplate';
import { inferKindEvidence } from './inferKindEvidence';
import type { localReferences } from './localReferences';
import { unknownKind } from './unknownKind';

/**
 * Require kind evidence from a declaration that authors this slot.
 * @param source - First authoring declaration, used to report a missing kind.
 * @param inputs - Slot declarations before expansion into in-field fragments.
 * @param declarations - Expanded contributions carrying the discriminator gates.
 * @param resolve - Local reference resolver shared with the rest of compilation.
 * @throws JSONSchemaError when the address has no kind or its evidence is invalid.
 */
export function assertKindEvidence(
  source: SchemaDeclaration,
  inputs: readonly SchemaDeclaration[],
  declarations: readonly SchemaDeclaration[],
  resolve: ReturnType<typeof localReferences>,
): void {
  const discriminated = new Set(
    declarations.flatMap(({ conditions }) =>
      conditions
        .filter(({ kind }) => kind === 'discriminator')
        .map(({ schemaPath }) => schemaPath),
    ),
  );
  let hasKind = false;
  for (const input of inputs) {
    if (input.controlGroup) continue;
    if (inferKindEvidence(input, resolve, discriminated)?.length)
      hasKind = true;
  }
  if (!hasKind) unknownKind(source.schemaPath);
}
