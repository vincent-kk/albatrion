import { selectFacetDeclarations } from '../../../../../blueprint';
import type { FieldReading } from '../../../../types/solvedState';
import type { CheckpointRow } from '../../projection/candidate/rows/CheckpointRow';
import { readCheckpointBindings } from '../../projection/candidate/rows/readCheckpointBindings';
import { expandDeclarationBinding } from '../../selection/declarationBinding';

/**
 * Restore the selected declarations of one certified occurrence from its row.
 * @param row - Native occurrence geometry stable across the borrowed interval
 * @param reading - Payload carrying that occurrence's selected declaration IDs
 * @returns The declarations and selected facets in their observation order.
 */
export function readBorrowedSelection(row: CheckpointRow, reading: FieldReading) {
  const declarations = readCheckpointBindings(row).map(expandDeclarationBinding);
  const selected = [];
  const remaining = declarations.slice();
  for (const id of reading.selectedDeclarationIds ?? []) {
    const index = remaining.findIndex((declaration) => declaration.id === id);
    const declaration = index < 0 ? undefined : remaining.splice(index, 1)[0];
    if (!declaration) throw new Error(`Missing selected declaration ${id} in ${reading.context.dataPath} from ${declarations.map(({ id }) => id).join(',')}`);
    selected.push(declaration);
  }
  return { declarations, selected, facets: selectFacetDeclarations(selected) };
}
