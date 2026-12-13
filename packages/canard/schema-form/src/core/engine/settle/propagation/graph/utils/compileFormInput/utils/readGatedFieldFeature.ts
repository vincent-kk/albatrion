import type { EdgeInput, Kind } from '../../../../../types/engineContract/formInput';
import type { CompileUnit } from '../../../../types/compileUnit';
import { readUnsupportedGate } from './readUnsupportedGate';

/**
 * Verify the field has one fixed declaration and an authored direct gate.
 * @param unit - The field's compilation unit.
 * @param edge - Its declared data layout.
 * @param parent - The local parent, or -1 at a graph root.
 * @param kinds - The field's solved kind candidates.
 * @returns The first refusal name, or undefined for a supported field.
 */
export function readGatedFieldFeature(unit: CompileUnit, edge: EdgeInput, parent: number, kinds: readonly Kind[]): string | undefined {
  if (edge.contributions.length !== 1) return 'severalBindings';
  if (kinds.length !== 1) return 'typeConflict';
  const declaration = edge.contributions[0];
  if (readUnsupportedGate(unit, parent, declaration)) return 'gate';
  return undefined;
}
