import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import type { ModelValue } from '../../../../types/modelData';
import type { FieldReading } from '../../../../types/solvedState';
import type { ProjectedField } from '../../../types/projectedField';
import { OccurrenceFlag } from '../../projection/candidate/rows/CheckpointRow';
import type { CheckpointRow } from '../../projection/candidate/rows/CheckpointRow';
import { readSelectedControl } from '../../selection/readSelectedControl';
import { readSelectedDefault } from '../../selection/readSelectedDefault';
import { readBorrowedSelection } from './readBorrowedSelection';

/**
 * Reconstruct observation inputs only when a retained occurrence is requested.
 * @param row - This version's occurrence and installed source
 * @param reading - Payload whose selected layout is certified unchanged
 * @param value - Exact current local value
 * @param output - Exact current local output
 * @returns Ephemeral metadata for the general settings, flag and departure readers. The prior reading's terminal source
 * and the row's closing flag are carried, so a reading that has either is rebuilt rather than kept (rule R).
 */
export function readBorrowedFieldFacts(
  row: CheckpointRow, reading: FieldReading, value: ModelValue, output: ModelValue,
): Extract<ProjectedField, { isLive: true }> {
  const source = row.observedSource;
  const { effectiveSchema: effective, context } = reading;
  if (!source || !effective) throw new Error('Missing published facts in a borrowed occurrence');
  const { declarations, selected, facets } = readBorrowedSelection(row, reading);
  const rule = row.template.kind === 'virtual' ? undefined : readSelectedDefault(facets);
  const target = rule && declarations.find(({ role }) => role === 'declaration');
  const held = source.rawContainer === undefined ? source.value : undefined;
  return {
    pointer: context.dataPath,
    template: row.template,
    entry: row.entry,
    inactiveKind: row.template.kind,
    isLive: true,
    ...(reading.terminalSource && { terminalSource: reading.terminalSource }),
    ...(row.flags & OccurrenceFlag.Closing ? { isClosing: true } : {}),
    strategy: reading.strategy,
    hasChildLayout: reading.hasChildLayout === true,
    canEditArray: reading.canEditArray === true,
    arrayTemplate: reading.arrayTemplate,
    isRequired: reading.isRequired === true,
    rank: row.nativeRank ?? reading.rank,
    declarations,
    selected,
    facets,
    derivedChoice: row.template.kind === 'virtual' ? undefined : readSelectedControl(facets, 'derived'),
    defaultChoice: rule && target ? { rule, target } : undefined,
    source,
    schemaPath: context.schemaPath,
    schema: context.jsonSchema,
    effective,
    types: row.nativeTypes ?? reading.types,
    hasTypeConflict: reading.hasTypeConflict === true,
    held,
    raw: held,
    isSuppliedByFormula: false,
    hasSplitLayout: reading.hasSplitLayout === true,
    isMisfit: reading.isMisfit === true,
    value,
    output,
    children: EMPTY_ARRAY,
  };
}
