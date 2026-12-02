import { hasOwnProperty } from '@winglet/common-utils/lib';

import type { SchemaDeclaration } from './compiledTemplate';
import { inferKindEvidence } from './inferKindEvidence';
import type { localReferences } from './localReferences';
import { readDeclarationTypes } from './readDeclarationTypes';
import { unknownKind } from './unknownKind';

/**
 * Check the kind of an address while the reference constructs its template.
 * @param source - First authoring declaration of the slot.
 * @param declarations - Resolved declarations reaching the same address.
 * @param depth - Property or item depth from the form root.
 * @param resolve - Local reference resolver shared with the rest of compilation.
 */
export function assertKindEvidence(
  source: SchemaDeclaration,
  declarations: readonly SchemaDeclaration[],
  depth: number,
  resolve: ReturnType<typeof localReferences>,
): void {
  if (
    declarations.some(
      ({ schema, conditions, controlGroup, declarationOnly }) =>
        !controlGroup &&
        !declarationOnly &&
        conditions.length === 0 &&
        hasOwnProperty(schema, 'type'),
    )
  )
    return;
  const discriminated = new Set(
    declarations.flatMap(({ conditions }) =>
      conditions
        .filter(({ kind }) => kind === 'discriminator')
        .map(({ schemaPath }) => schemaPath),
    ),
  );
  if (inferKindEvidence(source, resolve, discriminated)?.length) return;
  if (
    depth > 0 &&
    declarations.some(
      ({ schema, controlGroup }) =>
        !controlGroup && readDeclarationTypes(schema)?.length,
    )
  )
    return;
  unknownKind(source.schemaPath);
}
