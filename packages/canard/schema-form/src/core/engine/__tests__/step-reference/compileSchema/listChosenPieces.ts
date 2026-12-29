import { append } from '../append';
import { isRecord } from '../isRecord';
import type { ReferenceTarget, localReferences } from './localReferences';

/**
 * List the pieces of a fixed conjunction that a condition, a tag or an `if` chooses.
 * @param parts - The conjunction (`kindConjunction`).
 * @param resolve - Resource-aware local reference lookup.
 * @param discriminated - Locations of the branches a tag chooses.
 * @returns The pieces with their authored locations.
 */
export const listChosenPieces = (
  parts: readonly ReferenceTarget[],
  resolve: ReturnType<typeof localReferences>,
  discriminated: ReadonlySet<string>,
): ReferenceTarget[] =>
  parts.flatMap(({ schema, schemaPath }) => [
    ...['allOf', 'oneOf', 'anyOf'].flatMap((keyword) => {
      const members: unknown = schema[keyword];
      if (!Array.isArray(members)) return [];
      return members.flatMap((member: unknown, index) => {
        const piece = {
          schema: isRecord(member) ? member : {},
          schemaPath: append(append(schemaPath, keyword), String(index)),
        };
        return discriminated.has(piece.schemaPath) || hasCondition(piece, resolve)
          ? [piece]
          : [];
      });
    }),
    ...['then', 'else'].flatMap((keyword) => {
      const outcome: unknown = schema.if === undefined ? undefined : schema[keyword];
      return isRecord(outcome)
        ? [{ schema: outcome, schemaPath: append(schemaPath, keyword) }]
        : [];
    }),
  ]);

/** Tell whether a piece, or a definition its references pass through, states an `active`. */
function hasCondition(
  piece: ReferenceTarget,
  resolve: ReturnType<typeof localReferences>,
): boolean {
  const passed = new Set<string>();
  for (
    let { schema, schemaPath } = piece;
    !passed.has(schemaPath);
    { schema, schemaPath } = resolve(String(schema.$ref), schemaPath)
  ) {
    if (isRecord(schema.controls) && schema.controls.active !== undefined)
      return true;
    if (typeof schema.$ref !== 'string') return false;
    passed.add(schemaPath);
  }
  return false;
}
