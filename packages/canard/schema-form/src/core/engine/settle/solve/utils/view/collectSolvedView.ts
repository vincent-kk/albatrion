import type { BorrowedRunReading } from './BorrowedRunReading';
import { publicationCapture } from '../projection/publication/publicationCapture';
import { newlyLiveByFields } from '../../../utils/readings/newlyLiveByFields';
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
import { directProjectedChildren } from '../projection/utils/projectionReadings';
import { reachedChildOrdinals } from '../projection/recipes/reachedChildOrdinals';
import { CheckpointRows } from '../projection/candidate/rows/CheckpointRows';
import { PreorderContributors } from '../projection/candidate/rows/PreorderContributors';
import type { PredecessorContributors } from '../../types/solvedContributors';
import { AttachmentContexts } from './AttachmentContexts';
import { BorrowedPaths } from './BorrowedPaths';
import { CheckpointReadings } from './CheckpointReadings';
import { ViewRunSummaries } from './ViewRunSummaries';
import type { FlagAttempt } from './FlagAttempt';
import { FlagReaderIndex } from './FlagReaderIndex';
import { readChangedFlagInputs } from './utils/readChangedFlagInputs';
import { readAffectedFlagOccurrences } from './utils/readAffectedFlagOccurrences';
import { readSharedFlagReports } from './utils/readSharedFlagReports';
import { resolveFlagInvocation } from './utils/resolveFlagInvocation';
import { storeFlagInvocation } from './utils/storeFlagInvocation';
import type { FlagOccurrence } from './FlagOccurrence';
import { ViewRunBuilder } from './utils/ViewRunBuilder';
import { readReachedChildSegments } from './utils/readReachedChildSegments';
import { readInvalidatedChildren } from './utils/readInvalidatedChildren';
import { bindRunOccurrence } from './utils/bindRunOccurrence';
import { indexPublicationGateTargets } from './utils/indexPublicationGateTargets';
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
import { createViewContributors } from './utils/createViewContributors';
import { createBorrowedObservations } from './utils/createBorrowedObservations';
import { bindBorrowedLoadTypes } from './utils/bindBorrowedLoadTypes';
import { bindPublicationInputs } from '../projection/publication/bindPublicationInputs';
import { bindBorrowedAttachmentContexts } from './utils/bindBorrowedAttachmentContexts';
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

/** The successor can reuse terminal index of its live predecessor. */
const viewContributions = new WeakMap<object, Pick<PredecessorContributors, 'terminal'>>();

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
  const rootOutput = root.output;
  const rootValue = root.value;
  const captures = rootValue !== null && typeof rootValue === 'object'
    ? publicationCapture.current?.branches.get(rootValue) : undefined;
  const checkpoint = layoutDrafts.get(solution)?.rows ?? new CheckpointRows();
  const previousView = input.canonicalBindings?.previous;
  const previous = previousView && viewContributions.get(previousView);
  const beforeReadings = previousView?.fields;
  const previousRuns = beforeReadings instanceof CheckpointReadings &&
    beforeReadings.checkpoint.live === checkpoint.predecessor?.live
      ? ViewRunSummaries.get(beforeReadings) : undefined;
  const beforeTypes = previousView && 'loadTypes' in previousView ? previousView.loadTypes : undefined;
  const beforeStrategies = previousView && 'loadStrategies' in previousView ? previousView.loadStrategies : undefined;
  const borrowsLoad = !!load && previousRuns?.loadAtEntry && beforeTypes instanceof PreorderContributors;
  const instancesByPath = new BorrowedPaths(checkpoint.predecessor, root);
  const contributors = createViewContributors({
    terminal: previous?.terminal,
    attachments: previousRuns?.attachments,
    types: borrowsLoad ? beforeTypes : undefined,
    strategies: borrowsLoad && beforeStrategies instanceof PreorderContributors
      ? beforeStrategies : undefined,
  }, instancesByPath);
  const flagFacts = new PreorderContributors<FlagOccurrence>(previousRuns?.flags);
  const flagReaders = new FlagReaderIndex(previousRuns?.flagReaders);
  const runs = new ViewRunSummaries(contributors.attachments, flagReaders, flagFacts, !!load);
  const editors = [...Object.values(contributors), flagFacts];
  let loadTypes = load && contributors.types;
  let loadStrategies: typeof contributors.strategies | undefined;
  const { attachments, loads: activeOpeningLoads, openings, terminal: terminalSources } = contributors;
  const contexts = new AttachmentContexts();
  const expressions = readExpressionIndex(input.blueprint);
  const lineageAdvances: LineageAdvance[] = [];
  const instancesBySlot = checkpoint.bindings;
  const advanceDepths: DerivedAdvance[][] = [];
  const collectsAdvances = solution.exhausted.length === 0 &&
    !solution.lineageFailure && !solution.arrayFailure;
  const hasPriorOrder = beforeReadings instanceof CheckpointReadings &&
    beforeReadings.checkpoint.order === checkpoint.predecessor?.order;
  let unmatchedLifetimes = hasPriorOrder ? 0 : input.previouslyLiveInstances.size;
  const newlyLive: InstanceId[] = [];
  let ordinal = 0;
  let flagOrdinal = -1;
  let ownedAttempts: FlagAttempt[] = [];
  let flagField = root;
  let flagInstance: InstanceId | undefined;
  const flagEvaluator = createFlagEvaluator(
    root,
    input.context,
    expressions,
    instancesByPath,
    (attempt) => {
      if (flagInstance === undefined) throw new Error('Missing flag occurrence lifetime');
      if (flagOrdinal !== ordinal - 1) {
        flagOrdinal = ordinal - 1;
        ownedAttempts = [];
        flagFacts.set(String(flagInstance), { instance: flagInstance, attempts: ownedAttempts });
      }
      ownedAttempts.push(storeFlagInvocation(flagReaders, flagInstance, flagField, attempt));
    },
  );
  type FieldFrame = {
    field: ProjectedField;
    parent?: Pick<FieldReading, 'instance' | 'output' | 'localOutput' | 'context'>;
    lineage?: LineageCounts;
    canAllocate: boolean;
    isOverwritten: boolean;
    priorPreorder?: number;
    owner?: { readonly builder: ViewRunBuilder; readonly index: number };
  };
  const pending: (FieldFrame | (() => void))[] = [{ field: root, canAllocate: true, isOverwritten: false, priorPreorder: 0 }];
  const borrowed: BorrowedRunReading[] = [];
  const borrowedTypes: (BorrowedRunReading & { readonly live: number })[] = [];
  let borrowedCount = 0;
  const canBorrow = !!previousRuns && (!load || borrowsLoad) && collectsAdvances;
  const readPrevious = checkpoint.pinPreviousReadings();
  const invalidations = canBorrow ? checkpoint.readPublicationInvalidations(
    input.canonicalBindings?.keyEdits?.keys() ?? [],
    demands?.keys() ?? [],
  ) : [];
  const changedChildren = canBorrow ? checkpoint.readChangedPublicationChildren() : undefined;
  const priorGeometry = checkpoint.predecessor;
  const priorFlags = previousRuns?.flags;
  const gateOutputs = new Set<string>();
  const gateTargets = canBorrow && input.canonicalBindings
    ? indexPublicationGateTargets(input.canonicalBindings.owner, checkpoint.changedPublicationGates, solution.outcomes, gateOutputs)
    : undefined;
  const affectedFlagInstances = canBorrow && priorGeometry && previousRuns
    ? previousRuns.flagReaders.affected(readChangedFlagInputs(
        input, priorGeometry, previousView?.output, rootOutput,
        invalidations, solution.computed.keys(), gateOutputs,
      ))
    : undefined;
  const affectedFlags = affectedFlagInstances && priorFlags
    ? readAffectedFlagOccurrences(affectedFlagInstances, priorFlags)
    : undefined;
  let unsafe = 0;
  const charged = new Set<string>();
  let nextInstance = input.nextInstance;
  while (pending.length > 0) {
    if (typeof pending.at(-1) === 'function') {
      const complete = pending.pop();
      if (typeof complete === 'function') complete();
      continue;
    }
    const current = takeProjectedReading(pending);
    if (!current || typeof current === 'function') break;
    const { field, parent } = current;
    flagField = field;
    const ownerPreorder = ordinal;
    const ownerLive = checkpoint.publicationCount;
    if (current.owner) {
      const { builder, index } = current.owner;
      const start = ordinal;
      const live = checkpoint.publicationCount;
      const blocked = unsafe;
      pending.push(() => builder.add({
        first: index, until: index + 1, preorder: start, live,
        preorderWidth: ordinal - start,
        liveWidth: checkpoint.publicationCount - live,
        eligible: blocked === unsafe,
      }));
    }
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
    if (current.isOverwritten ||
      (source.instance !== undefined && checkpoint.hasReading(source.instance)) ||
      field.transition || field.origin || field.recursion || openingLoad || field.opening ||
      field.terminalSource || field.derivedChoice || demands?.has(source.slot) ||
      solution.computed.has(source.slot) ||
      (source.instance !== undefined && input.memory.get(source.instance)?.derivedKey !== undefined))
      unsafe++;
    const kept = borrowedCheckpointReadings.get(field);
    if (kept && !affectedFlagInstances?.has(kept.instance) &&
      !current.isOverwritten && kept.parent === parent?.instance &&
      source.instance === kept.instance && checkpoint.canKeepReading(source.slot, kept) &&
      input.memory.get(kept.instance)?.derivedKey === undefined &&
      !solution.computed.has(source.slot) &&
      (!parent || (!isArray(parent.localOutput) && Object.is(parent.output, parent.localOutput)) ||
        Object.is(kept.output, readOutput(rootOutput, field.pointer)))) {
      instancesByPath.set(field.pointer, kept.instance);
      if (collectsAdvances && !checkpoint.hasReading(kept.instance)) {
        if (input.previouslyLiveInstances.has(kept.instance)) unmatchedLifetimes--;
        else newlyLive.push(kept.instance);
      }
      flagReaders.forget(kept.instance);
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
    if (!field.isLive) unsafe++;
    const instance = existing ?? nextInstance++;
    flagInstance = instance;
    flagReaders.forget(instance);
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
      else newlyLive.push(instance);
      const advance = readDerivedAdvance(field, instance, heldKey, computation, isOverwritten);
      if (advance) {
        (advanceDepths[source.path.length] ??= []).push(advance);
        isOverwritten ||= 'value' in advance;
      }
    }
    const settings = readFieldSettings(field, computation, heldKey);
    const output = field.template.kind === 'virtual' ? undefined : readOutput(rootOutput, field.pointer);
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
      rootValue: rootOutput,
      rootJSONSchema: root.schema,
      context: input.context,
    };
    let parentReading: FieldFrame['parent'];
    let publishedReading: FieldReading | undefined;
    if (field.isLive) {
      const priorRecipes = previousRuns?.attachments.get(occurrence) ??
        readFieldAttachmentRecipes(checkpoint.readPreviousReading(instance));
      const recipes = collectAttachments(field, instance, expressions, priorRecipes);
      appendInjectionReader(reading, recipes);
      const published = Object.assign(reading, {
        context,
        strategy: field.strategy,
        departure: readDepartureSettings(field, expressions),
      });
      parentReading = published;
      publishedReading = published;
      const hasLocalContext = !recipes && !field.hasChildLayout &&
        (published.value === null || (typeof published.value !== 'object' && typeof published.value !== 'function')) &&
        !published.settings?.default &&
        !field.facets.some(({ schema }) => typeof schema === 'object' && schema.controls &&
          Object.keys(schema.controls).some((name) => name !== 'derived' && name !== 'active'));
      checkpoint.publish(
        field,
        input.canonicalBindings && source.instance === instance
          ? source : checkpoint.readInstalledSource(source.slot),
        retainLocalReading(published), hasLocalContext,
      );
      if (recipes) {
        attachments.set(occurrence, recipes);
        contexts.set(occurrence, instance, field.facets);
      }
    }
    const canAllocate =
      current.canAllocate &&
      !field.isDormantLayout &&
      canAllocateChildren(field);
    const transparent = parentReading && Object.is(parentReading.localOutput, parentReading.output);
    const arrayLength = isArray(parentReading?.output) ? parentReading.output.length : undefined;
    const priorLive = parentReading && checkpoint.predecessor?.order.position(parentReading.instance);
    const priorPreorder = current.priorPreorder;
    const before = parentReading && priorPreorder !== undefined && priorLive !== undefined && canBorrow && transparent && !isOverwritten
      ? ViewRunSummaries.before(checkpoint.readPreviousReading(parentReading.instance)) : undefined;
    const direct = before && before.canAllocate === canAllocate && before.arrayLength === arrayLength
      ? directProjectedChildren.get(field) : undefined;
    const reached = direct && reachedChildOrdinals.get(direct);
    const replayed = reached && checkpoint.readReplayedGroup(field, reached.origin);
    const builder = parentReading && field.hasChildLayout && transparent && !isOverwritten
      ? new ViewRunBuilder(ownerPreorder, ownerLive) : undefined;
    const groupOwner = publishedReading;
    if (groupOwner && builder)
      pending.push(() => ViewRunSummaries.write(groupOwner, {
        segments: builder.finish(), canAllocate, arrayLength,
      }));
    if (before && replayed && direct && reached && builder && priorPreorder !== undefined && priorLive !== undefined &&
      before.segments.at(-1)?.until === replayed.range.count) {
      const priorSegments = before.segments.map((segment) => ({
        ...segment, preorder: segment.preorder + priorPreorder, live: segment.live + priorLive,
      }));
      const changed = [...new Set([
        ...replayed.changed,
        ...reached.ordinals,
        ...(changedChildren?.get(field.source.slot) ?? []),
        ...[...(gateTargets?.get(field.pointer) ?? [])].flatMap((token) =>
          direct.pointerPositions?.get(token) ?? []),
        ...readInvalidatedChildren(priorSegments, invalidations),
      ])].sort((left, right) => left - right);
      const segments = Array.from(readReachedChildSegments(priorSegments, changed));
      for (let index = segments.length - 1; index >= 0; index--) {
        const segment = segments[index];
        pending.push(() => {
          const { first, until, live, preorder, liveWidth, preorderWidth } = segment;
          const liveEnd = live + (until - first) * liveWidth;
          const startLive = checkpoint.publicationCount;
          if ((!loadTypes || borrowsLoad) && segment.eligible && checkpoint.borrowPublication(live, liveEnd)) {
            const preorderEnd = preorder + (until - first) * preorderWidth;
            const startPreorder = ordinal;
            const liveShift = startLive - live;
            const preorderShift = startPreorder - preorder;
            let visibleLive = live;
            let priorPosition = preorder;
            for (const [key, occurrence] of affectedFlags?.entries(
              String(preorder).padStart(16, '0'), String(preorderEnd).padStart(16, '0'),
            ) ?? []) {
              const position = Number(key);
              if (priorFlags && priorPosition < position) {
                const from = priorPosition;
                flagEvaluator.share(() => readSharedFlagReports(priorFlags, from, position));
              }
              const previousPosition = priorGeometry?.order.position(occurrence.instance);
              const nextLive = Math.min(previousPosition === undefined ? liveEnd : previousPosition + 1, liveEnd);
              instancesByPath.expose(visibleLive, nextLive, ordinal);
              visibleLive = nextLive;
              for (const editor of editors)
                editor.advanceFrom(priorPosition, position + 1 - priorPosition, editor === attachments);
              priorPosition = position + 1;
              ordinal = priorPosition + preorderShift;
              const flagOwner = bindRunOccurrence(direct, segment, readPrevious, 'preorder')(position);
              if (!flagOwner) throw new Error('Missing reached field for a borrowed flag');
              flagReaders.forget(occurrence.instance);
              flagFacts.set(String(occurrence.instance), {
                instance: occurrence.instance,
                attempts: occurrence.attempts.map((cell) => storeFlagInvocation(
                  flagReaders, occurrence.instance, flagOwner,
                  flagEvaluator.replay(resolveFlagInvocation(flagOwner, cell)),
                )),
              });
            }
            if (priorFlags && priorPosition < preorderEnd) {
              const from = priorPosition;
              flagEvaluator.share(() => readSharedFlagReports(priorFlags, from, preorderEnd));
            }
            instancesByPath.expose(visibleLive, liveEnd, ordinal);
            if (preorderEnd > priorPosition)
              for (const editor of editors)
                editor.advanceFrom(priorPosition, preorderEnd - priorPosition, editor === attachments);
            ordinal = preorderEnd + preorderShift;
            if (liveEnd > live)
              borrowed.push({
                from: startLive, until: liveEnd + liveShift,
              });
            if (loadTypes)
              borrowedTypes.push({
                from: startPreorder,
                until: ordinal,
                live: startLive,
              });
            unmatchedLifetimes -= liveEnd - live;
            borrowedCount += liveEnd - live;
            builder.add({ ...segment, preorder: startPreorder, live: startLive });
            return;
          }
          for (let position = until - 1; position >= first; position--) {
            const child = direct.childAt(position);
            if (child) pending.push({ field: child, parent: parentReading, lineage, canAllocate, isOverwritten,
              priorPreorder: preorder + (position - first) * preorderWidth,
              owner: { builder, index: position } });
          }
        });
      }
      continue;
    }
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
        ...(builder && { owner: { builder, index } }),
      });
  }
  for (const editor of editors) editor.finish();
  if (contributors.strategies.size) loadStrategies = contributors.strategies;
  const derivedAdvance = advanceDepths.flat();
  const retire = (instance: InstanceId) => {
    flagReaders.forget(instance);
    if (collectsAdvances && input.memory.get(instance)?.derivedKey !== undefined)
      derivedAdvance.push({ instance, key: undefined });
  };
  if (publicationCapture.current?.hasNativeObservations)
    bindPublicationInputs(captures, checkpoint, rootOutput, loadTypes !== undefined);
  const coordinates = checkpoint.finishCoordinates(true, hasPriorOrder ? retire : undefined);
  const fields = new CheckpointReadings(coordinates, instancesBySlot, {
    context: input.context,
    rootValue: rootOutput,
    rootJSONSchema: root.schema,
  }, borrowedCount ? checkpoint.openBorrowedReadings() : undefined, borrowedCount
    ? createBorrowedObservations(captures, rootOutput, expressions, flagEvaluator.read, flagFacts, affectedFlagInstances, borrowed, borrowedCount)
    : undefined);
  if (loadTypes && borrowedTypes.length) bindBorrowedLoadTypes(loadTypes, borrowedTypes, fields, coordinates.order);
  contexts.bindFields(fields);
  if (borrowed.length && attachments.size)
    bindBorrowedAttachmentContexts(fields, attachments, contexts);
  runs.finish(fields);
  if (collectsAdvances) newlyLiveByFields.set(fields, newlyLive);
  if (!hasPriorOrder && collectsAdvances && unmatchedLifetimes > 0)
    for (const instance of input.previouslyLiveInstances)
      if (!fields.has(instance)) retire(instance);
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
    rootOutput,
    instancesBySlot,
    loadTypes,
    loadStrategies,
    input.blueprint.root,
    {
      sources: input.sources,
      baseline: {
        fields,
        output: rootOutput,
        context: input.context,
        instancesBySlot,
      },
    },
    defaultLoad,
  );
  const view = createSolvedView(
      {
        context: input.context,
        output: rootOutput,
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
  viewContributions.set(view, { terminal: terminalSources });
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
