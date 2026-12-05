import type { ModelValue } from '../../../../types/modelData';
import type { ProjectedField } from '../../../types/projectedField';
import { borrowedCheckpointReadings } from '../candidate/readings/borrowedCheckpointReadings';
import { publicationCapture } from './publicationCapture';
import type { PublicationField } from './PublicationField';

/**
 * Take the selected data of a native child without retaining its projection getters.
 * @param field - Child at an assembled occurrence
 * @param placeholder - Array value installed when a live child's output is absent
 * @returns Current version facts, including the original local value and published placeholder aliases.
 */
export function capturePublicationField(field: ProjectedField, placeholder: ModelValue): PublicationField {
  if (!field.isLive) return { types: field.types };
  const value = field.value;
  const output = field.output;
  const facts = {
    pointer: field.pointer,
    template: field.template,
    entry: field.entry,
    inactiveKind: field.inactiveKind,
    isLive: field.isLive,
    strategy: field.strategy,
    hasChildLayout: field.hasChildLayout,
    canEditArray: field.canEditArray,
    arrayTemplate: field.arrayTemplate,
    isRequired: field.isRequired,
    rank: field.rank,
    declarations: field.declarations,
    selected: field.selected,
    facets: field.facets,
    derivedChoice: field.derivedChoice,
    defaultChoice: field.defaultChoice,
    source: field.source,
    schemaPath: field.schemaPath,
    schema: field.schema,
    effective: field.effective,
    types: field.types,
    hasTypeConflict: field.hasTypeConflict,
    held: field.held,
    raw: field.raw,
    isSuppliedByFormula: field.isSuppliedByFormula,
    hasSplitLayout: field.hasSplitLayout,
    isMisfit: field.isMisfit,
    value,
    output,
    children: [],
  };
  return {
    types: facts.types,
    live: {
      facts,
      kept: borrowedCheckpointReadings.get(field),
      localOutput: output === undefined ? placeholder : output,
      children: value !== null && typeof value === 'object' ? publicationCapture.current?.get(value) : undefined,
    },
  };
}
