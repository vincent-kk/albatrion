// Frozen for judge W from collectSolvedView at 544b08ba1: the full walk with no kept reading, its row
// directory replaced by FrozenSlotDirectory and an insertion-ordered Map.
import { isArray } from '@winglet/common-utils/filter';

import type { InstanceId } from '@/schema-form/core/engine/settle/types/address';
import type { LineageCounts } from '@/schema-form/core/engine/settle/types/budget';
import type { DeclarationEvaluation } from '@/schema-form/core/engine/settle/types/settlementFailure';
import type { DerivedAdvance, SolveInput, SolveResult } from '@/schema-form/core/engine/settle/types/solve';
import type {
  FieldReading,
  InjectAttachment,
  SolvedView,
} from '@/schema-form/core/engine/settle/types/solvedState';
import type {
  LoadProtection,
  StrategyOpening,
} from '@/schema-form/core/engine/settle/types/sourceState';
import type { LayoutEquationResult } from '@/schema-form/core/engine/settle/solve/__tests__/fixtures/frozenSolve/types/equationResult';
import type { ProjectedField } from '@/schema-form/core/engine/settle/solve/types/projectedField';
import { readOutput } from '../../../utils/readings/readOutput';
import { readSlotStrategy } from '../../../utils/sources/readSlotStrategy';
import { readExpressionIndex } from '../selection/readExpressionIndex';
import { inheritLineage } from '../source/inheritLineage';
import { appendInjectionReader } from './appendInjectionReader';
import { canAllocateChildren } from './canAllocateChildren';
import { captureDefaultProjection } from './captureDefaultProjection';
import { collectAttachments } from './collectAttachments';
import { createDefaultPlacesReader } from './createDefaultPlacesReader';
import { createFlagEvaluator } from './createFlagEvaluator';
import { createSolvedView } from './createSolvedView';
import { FrozenSlotDirectory } from './FrozenSlotDirectory';
import { readActiveGatedBranches } from './readActiveGatedBranches';
import { readDepartureSettings } from './readDepartureSettings';
import { readDerivedAdvance } from './readDerivedAdvance';
import { readFieldSettings } from './readFieldSettings';
import { readPresentationFlags } from './readPresentationFlags';

/** Flags of a reading that is never published, because its field is not live. */
const UNPUBLISHED_FLAGS = Object.freeze({
  visible: false,
  readOnly: false,
  disabled: false,
});

/** Ordered allocation and charge facts returned with a completed solution. */
type LineageAdvance = Extract<
  SolveResult,
  { kind: 'solved' }
>['lineageAdvances'][number];

/** Changes a judge applies to the frozen walk to show that its comparison bites. */
export interface FrozenWalkMutation {
  /** Push the first two children of the first container with two or more children in swapped order. */
  readonly reverseTwoFrames?: boolean;
}

/** Everything the product view walk returns, computed by the frozen walk. */
export interface FrozenView {
  readonly view: SolvedView;
  readonly lineageAdvances: readonly LineageAdvance[];
  readonly nextInstance: InstanceId;
  readonly instancesByPath: ReadonlyMap<string, InstanceId>;
  readonly instancesBySlot: FrozenSlotDirectory;
  readonly flagEvaluations: readonly DeclarationEvaluation[];
  readonly derivedAdvance: readonly DerivedAdvance[];
}

/**
 * Attach canonical identities and metadata to the projected tree, building every reading anew.
 * @param input - Incoming instance supply and working form context
 * @param solution - Complete projection, graph and charged recursive requests
 * @param mutation - A deliberate defect, only for showing that judge W turns red
 * @returns The same members as the product walk
 */
export const collectSolvedView = (
  input: SolveInput,
  solution: LayoutEquationResult,
  mutation: FrozenWalkMutation = {},
): FrozenView => {
  const { load } = input;
  const { root, demands, defaultGraph } = solution;
  const fields = new Map<InstanceId, FieldReading>();
  let loadTypes = load && new Map<string, FieldReading['types']>();
  let loadStrategies: Map<string, FieldReading['strategy']> | undefined;
  let strategyOpenings: StrategyOpening[] | undefined;
  let activeOpeningLoads: Set<LoadProtection> | undefined;
  let terminalSources:
    | Map<string, NonNullable<FieldReading['terminalSource']>>
    | undefined;
  const expressions = readExpressionIndex(input.blueprint);
  const injects: InjectAttachment[] = [];
  const resets: SolvedView['resetInteraction'][number][] = [];
  const lineageAdvances: LineageAdvance[] = [];
  const instancesByPath = new Map<string, InstanceId>();
  const instancesBySlot = new FrozenSlotDirectory();
  const advanceDepths: DerivedAdvance[][] = [];
  const collectsAdvances = solution.exhausted.length === 0 &&
    !solution.lineageFailure && !solution.arrayFailure;
  const flagEvaluator = createFlagEvaluator(
    root,
    input.context,
    expressions,
    instancesByPath,
  );
  const pending: {
    field: ProjectedField;
    parent?: Pick<FieldReading, 'instance' | 'output' | 'localOutput'>;
    lineage?: LineageCounts;
    canAllocate: boolean;
    isOverwritten: boolean;
  }[] = [{ field: root, canAllocate: true, isOverwritten: false }];
  const charged = new Set<string>();
  let nextInstance = input.nextInstance;
  let isFrameSwapPending = mutation.reverseTwoFrames === true;
  while (pending.length > 0) {
    const current = pending.pop();
    if (!current) break;
    const { field, parent } = current;
    const { source } = field;
    const openingLoad = field.isLive ? field.openingLoad : undefined;
    if (field.opening || openingLoad) loadTypes ??= new Map();
    if (openingLoad) (activeOpeningLoads ??= new Set()).add(openingLoad);
    if (field.isLive && field.terminalSource)
      (terminalSources ??= new Map()).set(source.slot, field.terminalSource);
    if (
      loadTypes &&
      field.template.kind !== 'virtual' &&
      (field.isLive || !loadTypes.has(field.pointer))
    ) {
      loadTypes.set(field.pointer, field.types);
      const ownership = readSlotStrategy(source, field.strategy);
      if (ownership)
        (loadStrategies ??= new Map()).set(field.pointer, ownership);
    }
    const existing = source.instance ?? instancesBySlot.get(source.slot);
    if (
      existing === undefined &&
      !field.isLive &&
      (!current.canAllocate || field.isDormantLayout)
    ) {
      if (field.transition)
        lineageAdvances.push({
          kind: 'transition',
          change: field.transition,
          source,
        });
      continue;
    }
    const instance = existing ?? nextInstance++;
    if (!field.isLive) instancesBySlot.set(source.slot, instance);
    if (field.isLive || !instancesByPath.has(field.pointer))
      instancesByPath.set(field.pointer, instance);
    const demand = demands?.get(source.slot);
    const lineage = inheritLineage(input, source, current.lineage, demand);
    if (demand && !charged.has(source.slot)) {
      const owner = demand.ownerSlot === source.slot
        ? instance : instancesBySlot.get(demand.ownerSlot) ?? instance;
      charged.add(source.slot);
      lineageAdvances.push({
        kind: 'charged',
        demand: {
          instance: owner,
          declaration: demand.declaration,
          schemaPath: demand.declaration,
        },
        count: demand.count,
        origin: demand.origin,
        volume: demand.volume,
      });
    }
    const changesSelection = field.isLive && (
      source.template !== field.template.id || source.nodeType !== field.template.kind
    );
    if (field.opening || field.transition || existing === undefined || changesSelection) {
      const selectedSource = {
        ...source,
        instance,
        parent: parent?.instance,
        ...(field.isLive && {
          nodeType: field.template.kind,
          template: field.template.id,
        }),
      } satisfies typeof source;
      if (field.opening)
        (strategyOpenings ??= []).push({ ...field.opening, source: selectedSource });
      if (field.transition)
        lineageAdvances.push({
          kind: 'transition',
          change: field.transition,
          source: selectedSource,
        });
      if (existing === undefined)
        lineageAdvances.push({
          kind: 'created',
          instance: { source: selectedSource, lineage },
        });
      else if (changesSelection && !field.transition)
        lineageAdvances.push({ kind: 'selected', source: selectedSource });
    }
    const activeGatedBranches = field.isLive
      ? readActiveGatedBranches(field.selected)
      : undefined;
    const itemIndex = source.path.at(-1);
    const parentOutput = parent?.localOutput;
    const conflictDeclaration = field.effective.typeConflictDeclaration;
    const typeConflictSchemaPath =
      conflictDeclaration === undefined
        ? undefined
        : field.selected.find(
            ({ id, controlHost }) =>
              id === conflictDeclaration && controlHost === undefined,
          )?.schemaPath;
    const computation = solution.computed.get(source.slot);
    const heldKey = input.memory.get(instance)?.derivedKey;
    let isOverwritten = current.isOverwritten;
    if (collectsAdvances && field.isLive && !fields.has(instance)) {
      const advance = readDerivedAdvance(field, instance, heldKey, computation, isOverwritten);
      if (advance) {
        (advanceDepths[source.path.length] ??= []).push(advance);
        isOverwritten ||= 'value' in advance;
      }
    }
    const settings = readFieldSettings(field, computation, heldKey);
    const output = field.template.kind === 'virtual' ? undefined : readOutput(root.output, field.pointer);
    const reading: Omit<FieldReading, 'strategy' | 'departure' | 'injectDeclarations' | 'context'> = {
      instance,
      slot: source.slot,
      template: field.template.id,
      ...(field.template !== input.blueprint.nodes[field.template.id] && {
        selectedTemplate: field.template,
      }),
      ...(field.terminalSource && { terminalSource: field.terminalSource }),
      entry: field.entry,
      effectiveSchema: field.effective,
      parent: parent?.instance,
      path: source.path,
      types: field.types,
      ...(field.isLive && field.isMisfit && { isMisfit: true }),
      ...(field.hasTypeConflict && { hasTypeConflict: true }),
      ...(typeConflictSchemaPath !== undefined && { typeConflictSchemaPath }),
      ...(field.array && field.hasChildLayout && { isArrayBranch: true }),
      ...(field.hasChildLayout && { hasChildLayout: true }),
      ...(field.canEditArray && { canEditArray: true }),
      ...(field.arrayTemplate !== undefined && {
        arrayTemplate: field.arrayTemplate,
      }),
      ...(field.isRequired ? { isRequired: true } : {}),
      ...(field.hasSplitLayout && {
        hasSplitLayout: true,
        layoutSource: field.held,
      }),
      rank: field.rank,
      selectedDeclarationIds: field.selected.map(({ id }) => id),
      ...(activeGatedBranches && { activeGatedBranches }),
      settings,
      value: field.value,
      localOutput:
        field.output === undefined &&
        typeof itemIndex === 'number' &&
        isArray(parentOutput)
          ? parentOutput[itemIndex]
          : field.output,
      flags: field.isLive
        ? readPresentationFlags(field, flagEvaluator.evaluate)
        : UNPUBLISHED_FLAGS,
      output,
    };
    let parentReading: typeof pending[number]['parent'];
    if (field.isLive) {
      const context = {
        dataPath: field.pointer,
        schemaPath: field.schemaPath,
        jsonSchema: field.schema,
      };
      const attachments = collectAttachments(field, { instance, context }, expressions);
      appendInjectionReader(reading, attachments?.injects);
      const published = Object.assign(reading, {
        context,
        strategy: field.strategy,
        departure: readDepartureSettings(field, expressions),
      });
      parentReading = published;
      fields.set(instance, published);
      instancesBySlot.publish(source.slot, instance);
      if (attachments?.injects)
        for (const attachment of attachments.injects) injects.push(attachment);
      if (attachments?.resets)
        for (const attachment of attachments.resets) resets.push(attachment);
    }
    const canAllocate =
      current.canAllocate &&
      !field.isDormantLayout &&
      canAllocateChildren(field);
    const children = field.children;
    if (children.length > 0 && !parentReading) parentReading = reading;
    const frames = [];
    for (let index = children.length - 1; index >= 0; index--)
      frames.push({
        field: children[index],
        parent: parentReading,
        lineage,
        canAllocate,
        isOverwritten,
      });
    if (isFrameSwapPending && frames.length >= 2) {
      isFrameSwapPending = false;
      const last = frames.length - 1;
      [frames[last], frames[last - 1]] = [frames[last - 1], frames[last]];
    }
    for (const frame of frames) pending.push(frame);
  }
  const derivedAdvance = advanceDepths.flat();
  for (const instance of input.previouslyLiveInstances)
    if (collectsAdvances && !fields.has(instance) &&
      input.memory.get(instance)?.derivedKey !== undefined)
      derivedAdvance.push({ instance, key: undefined });
  const loadProtection = activeOpeningLoads
    ? {
        scopes: [...activeOpeningLoads]
          .flatMap(({ scopes }) => scopes)
          .concat(load?.scopes ?? []),
        defaults: [...activeOpeningLoads]
          .flatMap(({ scopes, defaults }) =>
            scopes.map((_, index) => defaults?.[index]),
          )
          .concat(load?.defaults ?? []),
        anchors: [...activeOpeningLoads]
          .flatMap(({ anchors }) => anchors)
          .concat(load?.anchors ?? []),
        enclosures: [...activeOpeningLoads].flatMap(
          ({ enclosures }) => enclosures ?? [],
        ),
      }
    : undefined;
  const defaultLoad = loadProtection ?? load;
  instancesBySlot.finishWalk(fields);
  const getDefaults = createDefaultPlacesReader(
    captureDefaultProjection(root, defaultLoad),
    root.output,
    instancesBySlot,
    loadTypes,
    loadStrategies,
    input.blueprint.root,
    {
      sources: input.sources,
      baseline: {
        fields,
        output: root.output,
        context: input.context,
        rootJSONSchema: root.schema,
        instancesBySlot,
      },
    },
    defaultLoad,
  );
  return {
    view: createSolvedView(
      {
        context: input.context,
        output: root.output,
        fields,
        rootJSONSchema: root.schema,
        instancesBySlot,
        ...(loadTypes && { loadTypes }),
        ...(loadStrategies && { loadStrategies }),
        ...(strategyOpenings && { strategyOpenings }),
        ...(terminalSources && { terminalSources }),
        ...(loadProtection && { loadProtection }),
      },
      getDefaults,
      defaultGraph,
      injects,
      resets,
    ),
    lineageAdvances,
    nextInstance,
    instancesByPath,
    instancesBySlot,
    flagEvaluations: flagEvaluator.evaluations,
    derivedAdvance,
  };
};
