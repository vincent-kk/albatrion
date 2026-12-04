import type { FieldReading } from '../../../types/solvedState';
import { sameModelValue } from '../../../utils/readings/sameModelValue';
import type { ProjectedField } from '../../types/projectedField';
import type { FlagEvaluator } from './createFlagEvaluator';
import { readPresentationFlags } from './readPresentationFlags';

/**
 * Preserve a local reading when completing registers has left its observation unchanged.
 * @param previous - Installed context-independent payload for the same lifetime
 * @param field - Current projected occurrence after the last register write
 * @param parent - Current selected parent lifetime
 * @param output - Canonical public output addressed by the current layout
 * @param settings - Current default, formula and output choices
 * @param evaluate - Evaluates presentation controls in the current context
 */
export function canKeepScalarReading(
  previous: FieldReading,
  field: ProjectedField,
  parent: FieldReading['parent'],
  output: FieldReading['output'],
  settings: FieldReading['settings'],
  evaluate: FlagEvaluator['evaluate'],
): boolean {
  const { source, selected } = field;
  const { selectedDeclarationIds: ids } = previous;
  const oldSettings = previous.settings;
  const keepsReading = field.isLive && !field.hasChildLayout && !field.transition &&
    !field.isClosing && !field.terminalSource && !field.opening && !field.openingLoad &&
    source.instance === previous.instance && source.slot === previous.slot && parent === previous.parent &&
    field.template.id === previous.template && field.entry === previous.entry &&
    field.strategy === previous.strategy && field.effective === previous.effectiveSchema &&
    !field.hasSplitLayout && !previous.hasSplitLayout &&
    !!previous.isMisfit === field.isMisfit && !!previous.isRequired === field.isRequired &&
    !!previous.hasTypeConflict === field.hasTypeConflict &&
    !!previous.canEditArray === field.canEditArray && previous.arrayTemplate === field.arrayTemplate &&
    previous.context.schemaPath === field.schemaPath &&
    previous.context.dataPath === field.pointer &&
    Object.is(previous.value, field.value) && Object.is(previous.localOutput, field.output) &&
    Object.is(previous.output, output) &&
    ids?.length === selected.length && selected.every(({ id }, ordinal) => id === ids[ordinal]) &&
    (previous.types === field.types || sameModelValue(previous.types, field.types, true)) &&
    (previous.rank === field.rank || sameModelValue(previous.rank, field.rank, true)) &&
    (previous.path === source.path || sameModelValue(previous.path, source.path, true)) &&
    oldSettings !== undefined && settings !== undefined &&
    oldSettings.derived === settings.derived &&
    (oldSettings.default === settings.default || sameModelValue(oldSettings.default, settings.default)) &&
    (oldSettings.projection === settings.projection || sameModelValue(oldSettings.projection, settings.projection));
  if (!keepsReading) return false;
  const flags = readPresentationFlags(field, evaluate);
  return flags.visible === previous.flags.visible &&
    flags.readOnly === previous.flags.readOnly && flags.disabled === previous.flags.disabled;
}
