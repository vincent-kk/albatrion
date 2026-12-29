import type { BlueprintNode } from '../../../../../structures/blueprint';
import type { MutableNode } from '../../../types/analysis';

/**
 * Give a template that is made again the behavior rows of the one it comes from, by the ids its declarations keep.
 * @param from - The template with the rows; one without rows gives none.
 * @param to - The new template, whose lazy child topology its rows read.
 */
export function carryDeclarationRows(
  { declarationRows }: BlueprintNode,
  to: MutableNode,
): void {
  if (!declarationRows) return;
  const rows = new Map<number, BlueprintNode>();
  for (const [id, row] of declarationRows)
    rows.set(
      id,
      Object.freeze(
        Object.create(to, Object.getOwnPropertyDescriptors(row)),
      ),
    );
  Object.defineProperty(to, 'declarationRows', { value: rows });
}
