import type { FieldReading } from '../../../../types/solvedState';
import type { ProjectedField } from '../../../types/projectedField';
import type { ProjectionState } from '../../../types/projectionState';
import { expandDeclarationBinding } from '../../selection/declarationBinding';
import { selectDeclarations } from '../../selection/selectDeclarations';
import { ChildFrontier } from '../discovery/childFrontier';
import { indexDefaultCapture } from '../discovery/indexDefaultCapture';
import { interpretValue } from '../interpretValue';
import { projectValue } from '../projectValue';
import type { CheckpointRow } from './CheckpointRow';
import { OCCURRENCE_TYPE_SHIFT, OccurrenceFlag } from './CheckpointRow';
import { encodeOccurrenceTypes } from './encodeOccurrenceTypes';
import { CheckpointScalarProjection } from './CheckpointScalarProjection';
import { readCheckpointBindings } from './readCheckpointBindings';
import { isCurrentCheckpointSource } from './isCurrentCheckpointSource';

/** Existing reading payloads borrowed by the active projection's certified scalar channels. */
export const borrowedCheckpointReadings = new WeakMap<ProjectedField, FieldReading>();

/**
 * Borrow selected reading channels whose undecided geometry and source tokens agree.
 * @param row - Predecessor occurrence and latest authoritative source
 * @param state - Current projection before evaluating its affected equations
 * @param channels - Discovery paths owned by the retained typed position
 * @returns Projection backed by the row, or absence when a channel needs rebinding
 */
export function readCheckpointScalar(
  row: CheckpointRow,
  state: ProjectionState,
  channels: ChildFrontier,
): ProjectedField | undefined {
  const { reading, source, template, entry } = row;
  if (!(row.flags & OccurrenceFlag.ScalarReading) || row.flags & OccurrenceFlag.RequiresProjection ||
    !source || !reading ||
    !reading.settings || !reading.effectiveSchema ||
    !isCurrentCheckpointSource(state.input, source) ||
    reading.strategy !== 'terminal' || row.flags >> OCCURRENCE_TYPE_SHIFT !== encodeOccurrenceTypes(reading.types))
    return undefined;
  const authored = entry?.declarations ?? template.declarations;
  const selected = reading.selectedDeclarationIds;
  const pointer = reading.context.dataPath;
  const declarations = row.flags & OccurrenceFlag.AllDeclarations
    ? undefined : readCheckpointBindings(row).map(expandDeclarationBinding);
  const chosen = declarations && selectDeclarations(state, declarations, pointer);
  if (!selected || selected.length !== (chosen?.length ?? row.bindings?.length ?? authored.length) ||
    !selected.every((id, ordinal) => {
      const binding = row.bindings?.[ordinal];
      return id === (chosen
        ? chosen[ordinal]?.id
        : binding ? 'authored' in binding ? binding.authored.id : binding.id : authored[ordinal]?.id);
    }))
    return undefined;
  const value = interpretValue(source.value, reading.types);
  const output = projectValue(value, reading.settings.projection, pointer === '');
  if (!Object.is(value, reading.value) || !Object.is(output, reading.localOutput))
    return undefined;
  const computed = state.computed.get(source.slot);
  const projected = new CheckpointScalarProjection(
    row, reading, source, reading.effectiveSchema, value, output, chosen, declarations,
  );
  if (computed?.strategy === 'terminal' &&
    computed.key.declaration === projected.derivedChoice?.schemaPath) {
    if (!Object.is(source.value, computed.value) || computed.isFormula) return undefined;
    return projected.withFormulaSupply();
  }
  if (channels & (ChildFrontier.Default | ChildFrontier.Loaded))
    indexDefaultCapture(projected, undefined, undefined);
  borrowedCheckpointReadings.set(projected, reading);
  return projected;
}
