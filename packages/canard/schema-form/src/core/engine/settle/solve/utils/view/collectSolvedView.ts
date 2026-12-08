import { readExpressionIndex } from '../selection/readExpressionIndex';
import { isArray } from '@winglet/common-utils/filter';

import type { InstanceId } from '../../../types/address';
import type { LineageCounts } from '../../../types/budget';
import type { DeclarationEvaluation } from '../../../types/settlementFailure';
import type { DerivedAdvance, SolveInput, SolveResult } from '../../../types/solve';
import type {
  FieldReading,
  SolvedView,
} from '../../../types/solvedState';
import type {
  LoadProtection,
  StrategyOpening,
} from '../../../types/sourceState';
import { compareFieldReading } from '../../../utils/readings/compareFieldReading';
import { readOutput } from '../../../utils/readings/readOutput';
import { readSlotStrategy } from '../../../utils/sources/readSlotStrategy';
import type { LayoutEquationResult } from '../../types/equationResult';
import type { ProjectedField } from '../../types/projectedField';
import { inheritLineage } from '../source/inheritLineage';
import { CheckpointRows } from '../projection/candidate/rows/CheckpointRows';
import { CheckpointReadings } from './CheckpointReadings';
import { canAllocateChildren } from './canAllocateChildren';
import { takeProjectedReading } from './takeProjectedReading';
import { captureDefaultProjection } from './captureDefaultProjection';
import { collectAttachments } from './collectAttachments';
import { appendInjectionReader } from './appendInjectionReader';
import { layoutDrafts } from './layoutDrafts';
import { createDefaultPlacesReader } from './createDefaultPlacesReader';
import { createFlagEvaluator } from './createFlagEvaluator';
import { createSolvedView } from './createSolvedView';
import { readActiveGatedBranches } from './readActiveGatedBranches';
import { readDepartureSettings } from './readDepartureSettings';
import { readDerivedAdvance } from './readDerivedAdvance';
import { readFieldSettings } from './readFieldSettings';
import { readPresentationFlags } from './readPresentationFlags';
import { holdFieldResult, readFieldResult } from './fieldResults';
import { type FieldContributor, mergeFieldResults } from './mergeFieldResults';
import { createInstancesByPath } from './createInstancesByPath';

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
 * default proposals and attachment identities throughout this solution. Every live reading
 * is built and compared with the result the preceding view holds for the same lifetime; when
 * every member is equal the held result is published. The attachment and terminal-source lists
 * are merged from the results in the contributor order.
 * @param input - Incoming instance supply and working form context
 * @param solution - Complete projection, graph and charged recursive requests
 * @returns Published solution, canonical allocation facts, the flag evaluations of the solution
 * and the changed set: each lifetime whose new reading was published, with its unequal members
 */
export const collectSolvedView = (
  input: SolveInput,
  solution: LayoutEquationResult,
): {
  view: SolvedView;
  lineageAdvances: readonly LineageAdvance[];
  nextInstance: InstanceId;
  instancesByPath: Pick<ReadonlyMap<string, InstanceId>, 'get'>;
  instancesBySlot: CheckpointRows['bindings'];
  flagEvaluations: readonly DeclarationEvaluation[];
  derivedAdvance: readonly DerivedAdvance[];
  changed: ReadonlyMap<InstanceId, readonly (keyof FieldReading)[]>;
} => {
  const { load } = input;
  const { root, demands, defaultGraph } = solution;
  const checkpoint = layoutDrafts.get(solution)?.rows ?? new CheckpointRows();
  let loadTypes = load && new Map<string, FieldReading['types']>();
  let loadStrategies: Map<string, FieldReading['strategy']> | undefined;
  let strategyOpenings: StrategyOpening[] | undefined;
  let activeOpeningLoads: Set<LoadProtection> | undefined;
  const expressions = readExpressionIndex(input.blueprint);
  const contributors: FieldContributor[] = [];
  const lineageAdvances: LineageAdvance[] = [];
  const instancesBySlot = checkpoint.bindings;
  const advanceDepths: DerivedAdvance[][] = [];
  const collectsAdvances = solution.exhausted.length === 0 &&
    !solution.lineageFailure && !solution.arrayFailure;
  const heldReadings = input.canonicalBindings?.previous?.fields;
  const changed = new Map<InstanceId, readonly (keyof FieldReading)[]>();
  checkpoint.retireFrom(input.previouslyLiveInstances);
  const flagEvaluator = createFlagEvaluator(root, input.context, expressions);
  const pending: {
    field: ProjectedField;
    parent?: Pick<FieldReading, 'instance' | 'output' | 'localOutput'>;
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
    if (collectsAdvances && field.isLive && !checkpoint.hasReading(instance)) {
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
      const built = Object.assign(reading, {
        context,
        strategy: field.strategy,
        departure: readDepartureSettings(field, expressions),
      });
      const held = readFieldResult(heldReadings, instance);
      const unequal = compareFieldReading(held?.reading, built, {
        held: held?.attachments,
        built: attachments,
      });
      const result = held && unequal.length === 0
        ? held : { reading: built, ...(attachments && { attachments }) };
      if (result !== held) changed.set(instance, unequal);
      parentReading = result.reading;
      checkpoint.publish(
        field,
        input.canonicalBindings && source.instance === instance
          ? source : checkpoint.readInstalledSource(source.slot),
        result.reading,
      );
      holdFieldResult(result);
      if (result.attachments || result.reading.terminalSource)
        contributors.push({ instance, slot: source.slot });
    }
    const canAllocate =
      current.canAllocate &&
      !field.isDormantLayout &&
      canAllocateChildren(field);
    const children = field.children;
    if (children.length > 0 && !parentReading) parentReading = reading;
    for (let index = children.length - 1; index >= 0; index--)
      pending.push({
        field: children[index],
        parent: parentReading,
        lineage,
        canAllocate,
        isOverwritten,
      });
  }
  const fields = new CheckpointReadings(checkpoint.finishCoordinates(), instancesBySlot);
  const { injects, resets, terminalSources } = mergeFieldResults(contributors, fields);
  const instancesByPath = createInstancesByPath(root, instancesBySlot);
  const derivedAdvance = advanceDepths.flat();
  if (collectsAdvances && checkpoint.retiresPreviouslyLive)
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
    flagEvaluations: flagEvaluator.readEvaluations(instancesByPath),
    derivedAdvance,
    changed,
  };
};
