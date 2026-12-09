import { EMPTY_ARRAY } from '@winglet/common-utils/constant';
import { isArray } from '@winglet/common-utils/filter';

import { selectFacetDeclarations } from '../../../../../../blueprint';
import { isPlainValueObject } from '../../../../../utils/readings/isPlainValueObject';
import type { GateFrame } from '../../../../types/boundDeclaration';
import type { ProjectedField, UnboundProjectedField } from '../../../../types/projectedField';
import type { ProjectionState } from '../../../../types/projectionState';
import { expandDeclarationBinding } from '../../../selection/declarationBinding';
import { readSelectedControl } from '../../../selection/readSelectedControl';
import { readSelectedDefault } from '../../../selection/readSelectedDefault';
import { selectDeclarations } from '../../../selection/selectDeclarations';
import { readSelectedSourceValue } from '../../../source/readSelectedSourceValue';
import { assembleFieldProjection } from '../../assembleFieldProjection';
import { interpretValue } from '../../interpretValue';
import type { projectField } from '../../projectField';
import { readProjectionGateKeys } from '../../projectField/readProjectionGateKeys';
import { ensureProjectionRecipes } from '../../recipes/ensureProjectionRecipes';
import { bindProjectedSchema } from '../../utils/bindProjectedSchema';
import { readRequiredNames } from '../../utils/readRequiredNames';
import { sameModelValue } from '../../../../../utils/readings/sameModelValue';
import type { CheckpointRow } from '../rows/CheckpointRow';
import { OCCURRENCE_TYPE_SHIFT, OccurrenceFlag } from '../rows/CheckpointRow';
import type { CheckpointVersion } from '../rows/CheckpointRows';
import { encodeOccurrenceTypes } from '../rows/encodeOccurrenceTypes';
import type { readCheckpointBranch } from './readCheckpointBranch';
import { readCheckpointBindings } from '../rows/readCheckpointBindings';
import { readCheckpointRoutes } from './readCheckpointRoutes';
import { isCurrentCheckpointSource } from '../sources/isCurrentCheckpointSource';

/**
 * Open an unchanged grouped occurrence while keeping child and native reads lazy. The requirement
 * names its children read come from its published reading, which the recorded grouping may predate.
 * @param row - Earlier occurrence, anchored to the still installed source
 * @param state - Undecided register observation used by its parent
 * @param previous - Sealed row and contribution addresses
 * @param project - Canonical projector for a reached or changed binding
 * @param openChildren - Read a compatible ordered range in the same pages
 * @returns Unchanged geometry with freshly pinned compound observations
 */
export function readCheckpointContainer(
  row: CheckpointRow,
  state: ProjectionState,
  previous: CheckpointVersion,
  project: typeof projectField,
  openChildren: typeof readCheckpointBranch,
): ProjectedField | undefined {
  const { group, source, reading, template, entry } = row;
  if (!group || !source || !reading?.settings || !reading.effectiveSchema ||
    !(row.flags & OccurrenceFlag.Live) || row.flags & OccurrenceFlag.RequiresProjection ||
    row.flags & OccurrenceFlag.AlternateChildren || reading.strategy !== 'branch' ||
    group.branch.hasTransientInputs || (!group.branch.shape.isObjectBranch && !group.branch.shape.isArrayBranch) ||
    !isCurrentCheckpointSource(state.input, source) ||
    row.flags >> OCCURRENCE_TYPE_SHIFT !== encodeOccurrenceTypes(reading.types))
    return undefined;

  const { shape, ancestors } = group.branch;
  const requiredNames = readRequiredNames(reading.effectiveSchema, shape.isObjectBranch);
  const prior = sameModelValue(group.branch.requiredNames, requiredNames, true)
    ? group.branch : { ...group.branch, requiredNames };
  const { context, types } = reading;
  const { dataPath: pointer } = context;
  const layouts = group.branch.layouts.map((layout) => ({
    template: layout.template,
    isLive: layout.isLive,
    declarations: layout.declarations.map(expandDeclarationBinding),
  }));
  let declarations: ProjectedField['declarations'] | undefined;
  const readDeclarations = () => declarations ??= readCheckpointBindings(row).map(expandDeclarationBinding);
  const selected = row.flags & OccurrenceFlag.AllDeclarations
    ? readDeclarations() : selectDeclarations(state, readDeclarations(), pointer);
  if (!reading.selectedDeclarationIds ||
    reading.selectedDeclarationIds.length !== selected.length ||
    !selected.every(({ id }, ordinal) => id === reading.selectedDeclarationIds?.[ordinal]))
    return undefined;
  const gateFrame: GateFrame = selected[0]?.gateFrame ?? { pointer };
  const templates = layouts.map(({ template }) => template);
  const readHeld = (current: ProjectionState) => readSelectedSourceValue(
    current.input,
    source,
    reading.hasSplitLayout ? types : EMPTY_ARRAY,
    false,
    templates,
    current.computed,
  );
  const held = readHeld(state);
  const accepted = interpretValue(held, types);
  const object = isPlainValueObject(accepted) ? accepted : undefined;
  const array = isArray(accepted) ? accepted : undefined;
  if (accepted !== undefined && (shape.isObjectBranch ? !object : !array))
    return undefined;

  const reopened = openChildren(state, previous, row, prior, {
    layouts,
    owner: { source, pointer, gateFrame, ancestors, requiredNames, rank: reading.rank },
    shape,
  }, object, array, project);
  if (!reopened) return undefined;
  const { contributions, objectEntries } = reopened.branch;
  const retainedCount = Math.max(0, source.retainedItemCount ?? 0);
  const choices = reading.settings.projection;
  const assembly = assembleFieldProjection(contributions, {
    ...readCheckpointRoutes(reopened.branch, choices.propertyOrder),
    shape: shape.isObjectBranch
      ? { kind: 'object', input: object, entries: objectEntries }
      : { kind: 'array', input: array, retainedCount },
    choices,
    isLive: true,
    pointer,
    isOpaque: false,
    indexesLoadChildren: state.input.load !== undefined && state.input.blueprint.capabilities.hasDerive,
    composesClosure: false,
  });
  const facets = selectFacetDeclarations(selected);
  const facts: UnboundProjectedField = {
    pointer,
    template,
    entry,
    inactiveKind: templates[0]?.kind ?? template.kind,
    isLive: true,
    strategy: 'branch',
    hasChildLayout: true,
    canEditArray: reading.canEditArray === true,
    isDormantLayout: (row.flags & OccurrenceFlag.Dormant) !== 0,
    arrayTemplate: reading.arrayTemplate,
    array: shape.isArrayBranch
      ? { boundLength: shape.boundLength, requestedLength: shape.requestedLength,
          hasRepeatedItems: layouts.some(({ isLive, template }) => isLive && template.item !== undefined) }
      : undefined,
    rank: reading.rank,
    isRequired: reading.isRequired === true,
    declarations: readDeclarations(),
    selected,
    facets,
    derivedChoice: readSelectedControl(facets, 'derived'),
    defaultChoice: undefined,
    source,
    schemaPath: context.schemaPath,
    effective: reading.effectiveSchema,
    types,
    hasTypeConflict: reading.hasTypeConflict === true,
    held,
    raw: held,
    hasSplitLayout: reading.hasSplitLayout === true,
    isSuppliedByFormula: false,
    isMisfit: reading.isMisfit === true,
    children: EMPTY_ARRAY,
    loadChildren: assembly.loadChildren,
    value: undefined,
    output: undefined,
  };
  const rule = readSelectedDefault(facets);
  const target = rule && facts.declarations.find(({ role }) => role === 'declaration');
  const choiceFacts = rule && target ? { ...facts, defaultChoice: { rule, target } } : facts;
  const projected = bindProjectedSchema(choiceFacts, assembly);
  state.journal?.computed.add(pointer);
  const recipes = ensureProjectionRecipes(state.computed);
  recipes.set(projected, {
    get gateKeys() {
      return readProjectionGateKeys(state, pointer, layouts.map(({ declarations }) => declarations));
    },
    branch: {
      facts: choiceFacts,
      contributions,
      entries: assembly.entries,
      get objectRoutes() { return assembly.object?.routes; },
      get arrayRoutes() { return assembly.arrayRoutes; },
      loadRoutes: assembly.loadRoutes,
      objectInput: object,
      replayChildren: group.branch.replayChildren,
      choices,
      readHeld,
      kind: shape.isObjectBranch ? 'object' : 'array',
      inputLength: array?.length,
      retainedCount,
      load: undefined,
    },
  });
  return projected;
}
