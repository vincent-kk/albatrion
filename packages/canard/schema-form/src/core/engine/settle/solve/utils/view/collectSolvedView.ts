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
} from '../../../types/sourceState';
import { readOutput } from '../../../utils/readings/readOutput';
import { readSlotStrategy } from '../../../utils/sources/readSlotStrategy';
import type { LayoutEquationResult } from '../../types/equationResult';
import type { ProjectedField } from '../../types/projectedField';
import { inheritLineage } from '../source/inheritLineage';
import { CheckpointRows } from '../projection/candidate/rows/CheckpointRows';
import type { SolvedContributors } from '../projection/candidate/rows/CheckpointRows';
import { PreorderContributors } from '../projection/candidate/rows/PreorderContributors';
import { AttachmentContexts } from './AttachmentContexts';
import { CheckpointReadings } from './CheckpointReadings';
import { borrowedCheckpointReadings } from '../projection/candidate/readings/borrowedCheckpointReadings';
import { retainLocalReading } from './retainLocalReading';
import { canAllocateChildren } from './canAllocateChildren';
import { takeProjectedReading } from './takeProjectedReading';
import { captureDefaultProjection } from './captureDefaultProjection';
import { collectAttachments } from './collectAttachments';
import { appendInjectionReader } from './appendInjectionReader';
import { readFieldAttachmentRecipes } from './readFieldAttachmentRecipes';
import { canKeepScalarReading } from './canKeepScalarReading';
import { layoutDrafts } from './layoutDrafts';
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

/** Opening identities are stable while any occurrence or pinned version owns them. */
const openingIds = new WeakMap<LoadProtection, string>();
let openingId = 0;

/** Solved view indexes expire independently of the attached published readings. */
const viewContributions = new WeakMap<object, SolvedContributors>();

/**
 * Group opening loads by their exact shared identity.
 * @param load - Load protection of an opening occurrence
 * @returns A stable key while the load belongs to any reachable version.
 */
function readOpeningIdentity(load: LoadProtection): string {
  const known = openingIds.get(load);
  if (known !== undefined) return known;
  const id = String(openingId++);
  openingIds.set(load, id);
  return id;
}

/**
 * Open empty visible prefixes over previously selected directories.
 * @param previous - Prior sealed contributor maps, when available
 * @returns The editors that collect the current Solve in preorder.
 */
function createContributors(previous?: SolvedContributors): SolvedContributors {
  return {
    types: new PreorderContributors(previous?.types),
    strategies: new PreorderContributors(previous?.strategies),
    terminal: new PreorderContributors(previous?.terminal),
    loads: new PreorderContributors(previous?.loads),
    openings: new PreorderContributors(previous?.openings),
    paths: new PreorderContributors(previous?.paths),
    attachments: new PreorderContributors(previous?.attachments),
  };
}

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
  instancesBySlot: CheckpointRows['bindings'];
  flagEvaluations: readonly DeclarationEvaluation[];
  derivedAdvance: readonly DerivedAdvance[];
} => {
  const { load } = input;
  const { root, demands, defaultGraph } = solution;
  const checkpoint = layoutDrafts.get(solution)?.rows ?? new CheckpointRows();
  const previousView = input.canonicalBindings?.previous;
  const previous = previousView && viewContributions.get(previousView);
  const contributors = createContributors(previous);
  const editors = Object.values(contributors);
  let loadTypes = load && contributors.types;
  let loadStrategies: typeof contributors.strategies | undefined;
  const { attachments, loads: activeOpeningLoads, openings, terminal: terminalSources } = contributors;
  const contexts = new AttachmentContexts();
  const expressions = readExpressionIndex(input.blueprint);
  const lineageAdvances: LineageAdvance[] = [];
  const instancesByPath = contributors.paths;
  const instancesBySlot = checkpoint.bindings;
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
  let ordinal = 0;
  while (pending.length > 0) {
    const current = takeProjectedReading(pending);
    if (!current) break;
    const { field, parent } = current;
    const { source } = field;
    for (const editor of editors) editor.enter();
    const occurrence = String(ordinal++);
    const openingLoad = field.isLive ? field.openingLoad : undefined;
    if (field.opening || openingLoad) loadTypes ??= contributors.types;
    if (openingLoad) activeOpeningLoads.set(readOpeningIdentity(openingLoad), openingLoad);
    if (field.isLive && field.terminalSource)
      terminalSources.set(source.slot, field.terminalSource);
    if (loadTypes && field.template.kind !== 'virtual') {
      const canSetStrategy = field.isLive || !loadTypes.has(field.pointer);
      loadTypes.set(field.pointer, field.types, field.isLive);
      const ownership = canSetStrategy && readSlotStrategy(source, field.strategy);
      if (ownership)
        (loadStrategies ??= contributors.strategies).set(field.pointer, ownership);
    }
    const kept = borrowedCheckpointReadings.get(field);
    if (kept && !current.isOverwritten && kept.parent === parent?.instance &&
      source.instance === kept.instance && checkpoint.canKeepReading(source.slot, kept) &&
      input.memory.get(kept.instance)?.derivedKey === undefined &&
      !solution.computed.has(source.slot) &&
      (!parent || (!isArray(parent.localOutput) && Object.is(parent.output, parent.localOutput)) ||
        Object.is(kept.output, readOutput(root.output, field.pointer)))) {
      instancesByPath.set(field.pointer, kept.instance);
      if (collectsAdvances && !checkpoint.hasReading(kept.instance) &&
        input.previouslyLiveInstances.has(kept.instance))
        unmatchedLifetimes--;
      checkpoint.publish(field, source, kept, true);
      continue;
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
    instancesByPath.set(field.pointer, instance, field.isLive);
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
        openings.set(occurrence, { ...field.opening, source: selectedSource });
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
      if (input.previouslyLiveInstances.has(instance)) unmatchedLifetimes--;
      const advance = readDerivedAdvance(field, instance, heldKey, computation, isOverwritten);
      if (advance) {
        (advanceDepths[source.path.length] ??= []).push(advance);
        isOverwritten ||= 'value' in advance;
      }
    }
    const settings = readFieldSettings(field, computation, heldKey);
    const output = field.template.kind === 'virtual' ? undefined : readOutput(root.output, field.pointer);
    const priorReading = !current.isOverwritten &&
      checkpoint.readPreviousLocalReading(instance);
    if (priorReading && canKeepScalarReading(priorReading, field, parent?.instance, output,
      settings, flagEvaluator.evaluate)) {
      checkpoint.publish(field, checkpoint.readInstalledSource(source.slot), priorReading, true);
      continue;
    }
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
    const context = {
      dataPath: field.pointer,
      schemaPath: field.schemaPath,
      jsonSchema: field.schema,
      parentValue: parent ? parent.output : null,
      parentJSONSchema: parent?.context.jsonSchema ?? null,
      rootValue: root.output,
      rootJSONSchema: root.schema,
      context: input.context,
    };
    let parentReading: typeof pending[number]['parent'];
    if (field.isLive) {
      const priorRecipes = previous?.attachments.get(occurrence) ??
        readFieldAttachmentRecipes(checkpoint.readPreviousReading(instance));
      const recipes = collectAttachments(field, instance, expressions, priorRecipes);
      appendInjectionReader(reading, recipes);
      const published = Object.assign(reading, {
        context,
        strategy: field.strategy,
        departure: readDepartureSettings(field, expressions),
      });
      parentReading = published;
      const hasLocalContext = !recipes && !field.hasChildLayout &&
        (published.value === null || (typeof published.value !== 'object' && typeof published.value !== 'function')) &&
        !published.settings?.default &&
        !field.facets.some(({ schema }) => typeof schema === 'object' && schema.controls &&
          Object.keys(schema.controls).some((name) => name !== 'derived' && name !== 'active'));
      checkpoint.publish(
        field,
        input.canonicalBindings && source.instance === instance
          ? source : checkpoint.readInstalledSource(source.slot),
        hasLocalContext ? retainLocalReading(published) : published, hasLocalContext,
      );
      if (recipes) {
        attachments.set(occurrence, recipes);
        contexts.set(occurrence, context, field.facets);
      }
    }
    const canAllocate =
      current.canAllocate &&
      !field.isDormantLayout &&
      canAllocateChildren(field);
    const children = field.children;
    if (children.length > 0 && !parentReading)
      parentReading = Object.assign(reading, { context });
    for (let index = children.length - 1; index >= 0; index--)
      pending.push({
        field: children[index],
        parent: parentReading,
        lineage,
        canAllocate,
        isOverwritten,
      });
  }
  for (const editor of editors) editor.finish();
  const fields = new CheckpointReadings(checkpoint.finishCoordinates(), instancesBySlot, {
    context: input.context,
    rootValue: root.output,
    rootJSONSchema: root.schema,
  });
  const derivedAdvance = advanceDepths.flat();
  if (collectsAdvances && unmatchedLifetimes > 0)
    for (const instance of input.previouslyLiveInstances)
      if (!fields.has(instance) && input.memory.get(instance)?.derivedKey !== undefined)
        derivedAdvance.push({ instance, key: undefined });
  const loadProtection = activeOpeningLoads.size
    ? {
        scopes: [...activeOpeningLoads.values()]
          .flatMap(({ scopes }) => scopes)
          .concat(load?.scopes ?? []),
        defaults: [...activeOpeningLoads.values()]
          .flatMap(({ scopes, defaults }) =>
            scopes.map((_, index) => defaults?.[index]),
          )
          .concat(load?.defaults ?? []),
        anchors: [...activeOpeningLoads.values()]
          .flatMap(({ anchors }) => anchors)
          .concat(load?.anchors ?? []),
        enclosures: [...activeOpeningLoads.values()].flatMap(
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
  const view = createSolvedView(
      {
        context: input.context,
        output: root.output,
        fields,
        instancesBySlot,
        ...(loadTypes && { loadTypes }),
        ...(loadStrategies && { loadStrategies }),
        ...(openings.size && { strategyOpenings: undefined }),
        ...(terminalSources.size && { terminalSources }),
        ...(loadProtection && { loadProtection }),
      },
      getDefaults,
      defaultGraph,
      { attachments, openings },
      contexts,
    );
  viewContributions.set(view, contributors);
  return {
    view,
    lineageAdvances,
    nextInstance,
    instancesByPath,
    instancesBySlot,
    flagEvaluations: flagEvaluator.evaluations,
    derivedAdvance,
  };
};
