import { readExpressionIndex } from '../selection/readExpressionIndex';
import { isArray } from '@winglet/common-utils/filter';

import type { InstanceId } from '../../../types/address';
import type { LineageCounts } from '../../../types/budget';
import type { DerivedAdvance, SolveInput, SolveResult } from '../../../types/solve';
import type {
  FieldReading,
  SolvedView,
} from '../../../types/solvedState';
import type {
  LoadProtection,
  StrategyOpening,
} from '../../../types/sourceState';
import { compareFieldReading } from './compareFieldReading';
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
import { createSolvedView } from './createSolvedView';
import { readActiveGatedBranches } from './readActiveGatedBranches';
import { readDepartureSettings } from './readDepartureSettings';
import { readDerivedAdvance } from './readDerivedAdvance';
import { readFieldSettings } from './readFieldSettings';
import { readPresentationFlags } from './readPresentationFlags';
import { type FieldResult, holdFieldResult, readFieldResult } from './fieldResults';
import { keepEqualResult } from '../../../../utils/trace/keepEqualResult';
import { type FieldContributor, mergeFieldResults } from './mergeFieldResults';
import { createInstancesByPath } from './createInstancesByPath';
import { comparePosition } from '../../../utils/order/comparePosition';
import type { ReachedOccurrence } from '../projection/candidate/rows/collectAsked';
import { type JournalNode, indexJournal } from './indexJournal';
import { type LoadEntries, mergeLoadTypes } from './mergeLoadTypes';
import { readFrameReach } from './readFrameReach';
import { readJournalNode } from './readJournalNode';
import { type ReachedChild, selectReachedChildren } from './selectReachedChildren';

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

/** An occurrence the view reaches, with the frame its parent hands it. */
interface ViewFrame {
  readonly field: ProjectedField;
  readonly parent?: Pick<FieldReading, 'instance' | 'output' | 'localOutput'>;
  readonly lineage?: LineageCounts;
  readonly canAllocate: boolean;
  readonly isOverwritten: boolean;
  /** The journal index node at its pointer; undefined until the index is read, null when it names nothing there. */
  readonly node: JournalNode | null | undefined;
}

/**
 * Schedule reached children so that the first in rank order is taken first.
 * @param pending - The walk's stack of frames still to visit; the children are pushed onto it
 * @param children - The routed children in rank order, each with its journal index node
 * @param frame - The members every child's frame takes from its parent's visit
 */
function pushReached(
  pending: ViewFrame[],
  children: readonly ReachedChild[],
  frame: Pick<ViewFrame, 'parent' | 'lineage' | 'canAllocate' | 'isOverwritten'>,
): void {
  for (let index = children.length - 1; index >= 0; index--) {
    const { field, node } = children[index];
    pending.push({ ...frame, field, node });
  }
}

/**
 * Write the load-list entry a reached occurrence contributes: its pointer, types and slot strategy.
 * @param entries - The Solve's load-list columns; one value is appended to each
 * @param field - The reached occurrence, at or after the rank the load lists start from
 */
function appendLoadEntry(entries: LoadEntries, field: ProjectedField): void {
  entries.pointers.push(field.pointer);
  entries.types.push(field.types);
  entries.strategies.push(readSlotStrategy(field.source, field.strategy));
  entries.isLive.push(field.isLive);
  entries.ranks.push(field.rank);
}

/**
 * Attach canonical identities and metadata to the projected tree. The view is the merge, in rank
 * order, of one result per occurrence. The walk descends from the root and runs the body at every
 * occurrence it reaches: a child is reached when the journal names its pointer or one below it,
 * when its parent has no held result, or when the frame rule forces it (`readFrameReach`). The
 * body builds the reading, compares it with the held result and publishes the held result when
 * every member is equal; only reached occurrences emit events. Nothing is held without a preceding
 * view and a journal; then every occurrence is reached. The close asks only the lifetimes the
 * descent can have lost (`collectAsked`), and the attachment, terminal-source and load lists are
 * merged from the kept and the reached results in rank order.
 * @param input - Incoming instance supply and working form context
 * @param solution - Complete projection, graph and charged recursive requests
 * @returns Published solution, canonical allocation facts and the changed set: each lifetime whose new reading was published, with its unequal members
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
  derivedAdvance: readonly DerivedAdvance[];
  changed: ReadonlyMap<InstanceId, readonly (keyof FieldReading)[]>;
} => {
  const { load } = input;
  const { root, demands, defaultGraph } = solution;
  const drafts = layoutDrafts.get(solution);
  const checkpoint = drafts?.rows ?? new CheckpointRows();
  const decisions = drafts?.decisions;
  if (!decisions) throw new Error('A solution has no layout decision register');
  let listsFrom = load && root.rank;
  const loadEntries: LoadEntries = { pointers: [], types: [], strategies: [], isLive: [], ranks: [] };
  let strategyOpenings: StrategyOpening[] | undefined;
  let activeOpeningLoads: Set<LoadProtection> | undefined;
  const expressions = readExpressionIndex(input.blueprint);
  const contributors: FieldContributor[] = [];
  const lineageAdvances: LineageAdvance[] = [];
  const instancesBySlot = checkpoint.bindings;
  const advanceDepths: DerivedAdvance[][] = [];
  const collectsAdvances = solution.exhausted.length === 0 &&
    !solution.lineageFailure && !solution.arrayFailure;
  const journal = checkpoint.journal;
  const previous = input.canonicalBindings?.previous;
  // Nothing is held without a journal: no change of a consumed fact could be shown absent.
  const heldReadings = journal && previous?.fields;
  const reached: ReachedOccurrence[] = [];
  const changed = new Map<InstanceId, readonly (keyof FieldReading)[]>();
  checkpoint.openView(input.previouslyLiveInstances, {
    held: heldReadings,
    previousSlots: heldReadings && previous?.instancesBySlot,
    reached,
    contributors,
  });
  // Read before the journal is indexed: projecting the root's output may still add to it.
  const rootOutput = root.output;
  let journalIndex: JournalNode | undefined;
  // Built at the first occurrence whose children are not all due; a walk with nothing held never builds it.
  const readNode = (frame: ViewFrame): JournalNode | null => {
    if (frame.node !== undefined) return frame.node;
    if (!journal) return null;
    return readJournalNode(journalIndex ??= indexJournal(journal), frame.field.pointer);
  };
  const pending: ViewFrame[] = [
    { field: root, canAllocate: true, isOverwritten: false, node: undefined },
  ];
  const charged = new Set<string>();
  let nextInstance = input.nextInstance;
  while (pending.length > 0) {
    const current = takeProjectedReading(pending);
    if (!current) break;
    const { field, parent } = current;
    const { source } = field;
    const existing = source.instance ?? instancesBySlot.get(source.slot);
    const held = field.isLive && existing !== undefined ? readFieldResult(heldReadings, existing) : undefined;
    const canAllocate = current.canAllocate && !field.isDormantLayout && canAllocateChildren(field);
    const openingLoad = field.isLive ? field.openingLoad : undefined;
    if (field.opening || openingLoad) listsFrom ||= field.rank;
    if (openingLoad) (activeOpeningLoads ??= new Set()).add(openingLoad);
    if (listsFrom && field.template.kind !== 'virtual') appendLoadEntry(loadEntries, field);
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
      reached.push({ slot: source.slot, instance: undefined, hasUnrouted: false });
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
    const output = field.template.kind === 'virtual' ? undefined : readOutput(rootOutput, field.pointer);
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
        ? readPresentationFlags(field, decisions)
        : UNPUBLISHED_FLAGS,
      output,
    };
    let parentReading: ViewFrame['parent'];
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
      const unequal = compareFieldReading(held?.reading, built, {
        held: held?.attachments,
        built: attachments,
      });
      const result = keepEqualResult<FieldResult>(
        held,
        { reading: built, ...(attachments && { attachments }) },
        () => unequal.length === 0,
      );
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
        contributors.push({ instance, slot: source.slot, rank: field.rank });
    }
    const childParent = parentReading ?? reading;
    const reach = readFrameReach(held?.reading, childParent);
    if (reach === true) {
      const children = field.children;
      const { node } = current;
      for (let index = children.length - 1; index >= 0; index--)
        pending.push({
          field: children[index],
          parent: childParent,
          lineage,
          canAllocate,
          isOverwritten,
          node: node && readJournalNode(node, children[index].pointer),
        });
      reached.push({ slot: source.slot, instance: field.isLive ? instance : undefined, hasUnrouted: false });
      continue;
    }
    const routed = selectReachedChildren(field, readNode(current), reach);
    reached.push({ slot: source.slot, instance: field.isLive ? instance : undefined, hasUnrouted: routed.hasUnrouted });
    pushReached(pending, routed.children, { parent: childParent, lineage, canAllocate, isOverwritten });
  }
  const coordinates = checkpoint.finishCoordinates();
  const fields = new CheckpointReadings(coordinates, instancesBySlot);
  const { injects, resets, terminalSources } = mergeFieldResults(coordinates.contributors, fields);
  const start = listsFrom;
  const lists = start && mergeLoadTypes(loadEntries, fields.values(), (reading) => {
    const template = reading.selectedTemplate ?? input.blueprint.nodes[reading.template];
    return !checkpoint.hasReading(reading.instance) && template?.kind !== 'virtual' &&
      comparePosition(reading.rank, start) >= 0;
  });
  const loadTypes = lists ? lists.loadTypes : undefined;
  const loadStrategies = lists ? lists.loadStrategies : undefined;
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
    derivedAdvance,
    changed,
  };
};
