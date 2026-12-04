import { readExpressionIndex } from '../selection/readExpressionIndex';
import { isArray } from '@winglet/common-utils/filter';

import { SlotBindings } from '../../../utils/sources/SlotBindings';
import type { InstanceId } from '../../../types/address';
import type { LineageCounts } from '../../../types/budget';
import type { DeclarationEvaluation } from '../../../types/settlementFailure';
import type { DerivedAdvance, SolveInput, SolveResult } from '../../../types/solve';
import type {
  FieldReading,
  InjectAttachment,
  SolvedView,
} from '../../../types/solvedState';
import type {
  LoadProtection,
  StrategyOpening,
} from '../../../types/sourceState';
import { readOutput } from '../../../utils/readings/readOutput';
import { readSlotStrategy } from '../../../utils/sources/readSlotStrategy';
import type { LayoutEquationResult } from '../../types/equationResult';
import type { ProjectedField } from '../../types/projectedField';
import { inheritLineage } from '../source/inheritLineage';
import { canAllocateChildren } from './canAllocateChildren';
import { takeProjectedReading } from './takeProjectedReading';
import { captureDefaultProjection } from './captureDefaultProjection';
import { collectAttachments } from './collectAttachments';
import { createDefaultPlacesReader } from './createDefaultPlacesReader';
import { createFlagEvaluator } from './createFlagEvaluator';
import { createSolvedView } from './createSolvedView';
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

/**
 * Attach canonical identities and metadata to the projected tree.
 * Captured facts reproduce the projection's ordered reads, with the same lazy
 * default proposals and attachment identities throughout this solution.
 * @param input - Incoming instance supply and working form context
 * @param solution - Complete projection, graph and charged recursive requests
 * @returns Published solution, canonical allocation facts and the flag evaluations of the solution
 */
export const collectSolvedView = (
  input: SolveInput,
  solution: LayoutEquationResult,
): {
  view: SolvedView;
  lineageAdvances: readonly LineageAdvance[];
  nextInstance: InstanceId;
  instancesByPath: ReadonlyMap<string, InstanceId>;
  instancesBySlot: SlotBindings;
  flagEvaluations: readonly DeclarationEvaluation[];
  derivedAdvance: readonly DerivedAdvance[];
} => {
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
  const instancesBySlot = new SlotBindings();
  const advanceDepths: DerivedAdvance[][] = [];
  const collectsAdvances = solution.exhausted.length === 0 &&
    !solution.lineageFailure && !solution.arrayFailure;
  let unmatchedLifetimes = input.previouslyLiveInstances.size;
  const flagEvaluator = createFlagEvaluator(
    root,
    input.context,
    expressions,
    instancesByPath,
  );
  const pending: {
    field: ProjectedField;
    parent?: Pick<FieldReading, 'instance' | 'output' | 'localOutput' | 'context'>;
    lineage?: LineageCounts;
    canAllocate: boolean;
    isOverwritten: boolean;
  }[] = [{ field: root, canAllocate: true, isOverwritten: false }];
  const charged = new Set<string>();
  let nextInstance = input.nextInstance;
  while (pending.length > 0) {
    const current = takeProjectedReading(pending);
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
    instancesBySlot.set(
      source.slot,
      instance,
      input.canonicalBindings && field.isLive ? source : undefined,
    );
    if (field.isLive || !instancesByPath.has(field.pointer))
      instancesByPath.set(field.pointer, instance);
    const demand = demands?.get(source.slot);
    const lineage = inheritLineage(input, source, current.lineage, demand);
    if (demand && !charged.has(source.slot)) {
      const owner = instancesBySlot.get(demand.ownerSlot) ?? instance;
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
      (strategyOpenings ??= []).push({
        ...field.opening,
        source: selectedSource,
      });
    if (field.transition)
      lineageAdvances.push({
        kind: 'transition',
        change: field.transition,
        source: selectedSource,
      });
    if (existing === undefined) {
      lineageAdvances.push({
        kind: 'created',
        instance: { source: selectedSource, lineage },
      });
    }
    if (
      field.isLive &&
      !field.transition &&
      existing !== undefined &&
      (source.template !== selectedSource.template ||
        source.nodeType !== selectedSource.nodeType)
    )
      lineageAdvances.push({ kind: 'selected', source: selectedSource });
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
    let attachments: ReturnType<typeof collectAttachments>;
    const computation = solution.computed.get(source.slot);
    const heldKey = input.memory.get(instance)?.derivedKey;
    let isOverwritten = current.isOverwritten;
    if (collectsAdvances && field.isLive && !fields.has(instance)) {
      if (input.previouslyLiveInstances.has(instance)) unmatchedLifetimes--;
      const advance = readDerivedAdvance(field, instance, heldKey, computation, isOverwritten);
      if (advance) {
        (advanceDepths[source.path.length] ??= []).push(advance);
        isOverwritten ||= 'value' in advance;
      }
    }
    const reading: Omit<FieldReading, 'strategy' | 'departure'> = {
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
      settings: readFieldSettings(field, computation, heldKey),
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
      output:
        field.template.kind === 'virtual'
          ? undefined
          : readOutput(root.output, field.pointer),
      get injectDeclarations() {
        return attachments?.injects?.map(({ rule }) => rule.declaration) ?? [];
      },
      context: {
        dataPath: field.pointer,
        schemaPath: field.schemaPath,
        jsonSchema: field.schema,
        parentValue: parent ? parent.output : null,
        parentJSONSchema: parent?.context.jsonSchema ?? null,
        rootValue: root.output,
        rootJSONSchema: root.schema,
        context: input.context,
      },
    };
    if (field.isLive) {
      attachments = collectAttachments(field, reading, expressions);
      fields.set(
        instance,
        Object.assign(reading, {
          strategy: field.strategy,
          departure: readDepartureSettings(field, expressions),
        }),
      );
      if (attachments?.injects)
        for (const attachment of attachments.injects) injects.push(attachment);
      if (attachments?.resets)
        for (const attachment of attachments.resets) resets.push(attachment);
    }
    const canAllocate =
      current.canAllocate &&
      !field.isDormantLayout &&
      canAllocateChildren(field);
    for (let index = field.children.length - 1; index >= 0; index--)
      pending.push({
        field: field.children[index],
        parent: reading,
        lineage,
        canAllocate,
        isOverwritten,
      });
  }
  const derivedAdvance = advanceDepths.flat();
  if (collectsAdvances && unmatchedLifetimes > 0)
    for (const instance of input.previouslyLiveInstances)
      if (!fields.has(instance) && input.memory.get(instance)?.derivedKey !== undefined)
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
  // Closures and getters created here must never reference input or the projected
  // tree; a shared closure scope would keep the previous solution alive.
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
