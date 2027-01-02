import type { Kind } from '../types';
import type { SchemaDeclaration } from './compiledTemplate';
import { inferChosenKinds } from './inferChosenKinds';
import { inferKindEvidence } from './inferKindEvidence';
import type { localReferences } from './localReferences';

/**
 * Combine the kind evidence authored at an address, independent of selection.
 * @param inputs - Property, item, or root declarations before in-field expansion.
 * @param declarations - Expanded declarations that identify discriminator branches.
 * @param resolve - Resource-aware local reference lookup.
 * @returns Authored kinds in first evidence order, with number subsuming integer.
 */
export function readAuthoredKinds(
  inputs: readonly SchemaDeclaration[],
  declarations: readonly SchemaDeclaration[],
  resolve: ReturnType<typeof localReferences>,
): readonly Kind[] {
  const discriminated = new Set(
    declarations.flatMap(({ conditions }) =>
      conditions.flatMap(({ kind, schemaPath }) =>
        kind === 'discriminator' ? [schemaPath] : [],
      ),
    ),
  );
  const kinds = new Set<Kind>();
  for (const input of inputs) {
    if (input.controlGroup || input.admissionOnly) continue;
    const notes = { readAuthoredKinds: true as const };
    const evidence = inferKindEvidence(input, resolve, discriminated, notes);
    for (const kind of evidence?.length
      ? evidence
      : inferChosenKinds(input, resolve, discriminated, notes))
      kinds.add(kind);
  }
  if (kinds.has('number')) kinds.delete('integer');
  return [...kinds];
}
