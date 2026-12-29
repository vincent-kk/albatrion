import type { Kind } from '../types';
import { inferKindEvidence } from './inferKindEvidence';
import { kindConjunction } from './kindConjunction';
import { listChosenPieces } from './listChosenPieces';
import type { ReferenceTarget, localReferences } from './localReferences';

/**
 * Read the kinds of a declaration that states none without a condition: those of its pieces with one, and of the pieces
 * inside a piece that has none itself. The node of a field is fixed before any condition is read, so each of them counts.
 * @param source - The declaration.
 * @param resolve - Resource-aware local reference lookup.
 * @param discriminated - Locations of the branches a tag chooses.
 * @param notes - What the inference records (`inferKindEvidence`).
 * @returns The kinds in the order of the pieces, without repetition.
 */
export function inferChosenKinds(
  source: ReferenceTarget,
  resolve: ReturnType<typeof localReferences>,
  discriminated: ReadonlySet<string>,
  notes: Parameters<typeof inferKindEvidence>[3],
): readonly Kind[] {
  const passed = new Set<string>();
  const read = (declaration: ReferenceTarget): readonly Kind[] => {
    if (passed.has(declaration.schemaPath)) return [];
    passed.add(declaration.schemaPath);
    return listChosenPieces(
      kindConjunction(declaration, resolve, []),
      resolve,
      discriminated,
    ).flatMap((piece) => {
      const kinds = inferKindEvidence(piece, resolve, discriminated, notes);
      return kinds?.length ? kinds : read(piece);
    });
  };
  return [...new Set(read(source))];
}
