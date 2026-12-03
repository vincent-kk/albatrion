import { isArray } from '@winglet/common-utils/filter';

import type { InstanceId } from '../../../types/address';
import type { DeclarationEvaluation } from '../../../types/settlementFailure';
import type {
  CreatedInstance,
  SolveInput,
  SolveResult,
} from '../../../types/solve';
import type { FieldReading, SolvedView } from '../../../types/solvedState';
import type {
  LoadProtection,
  StrategyOpening,
} from '../../../types/sourceState';
import { isWithinPath } from '../../../utils/readings/isWithinPath';
import { readOutput } from '../../../utils/readings/readOutput';
import { readSlotStrategy } from '../../../utils/sources/readSlotStrategy';
import type { EquationResult } from '../../types/equationResult';
import type { ProjectedField } from '../../types/projectedField';
import { canAllocateChildren } from './canAllocateChildren';
import { collectAttachments } from './collectAttachments';
import { collectDefaultDependencies } from './collectDefaultDependencies';
import { createDefaultPlacesReader } from './createDefaultPlacesReader';
import { createFlagEvaluator } from './createFlagEvaluator';
import { readActiveGatedBranches } from './readActiveGatedBranches';
import { readDepartureSettings } from './readDepartureSettings';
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
 * @param input - Incoming instance supply and working form context
 * @param solution - Complete projection, graph and charged recursive requests
 * @returns Published solution, canonical allocation facts and the flag evaluations of the solution
 */
export const collectSolvedView = (
  input: SolveInput,
  solution: EquationResult,
): {
  view: SolvedView;
  lineageAdvances: readonly LineageAdvance[];
  nextInstance: InstanceId;
  instancesByPath: ReadonlyMap<string, InstanceId>;
  instancesBySlot: ReadonlyMap<string, InstanceId>;
  flagEvaluations: readonly DeclarationEvaluation[];
} => {
  const { load } = input;
  const { root, demands } = solution;
  const fields = new Map<InstanceId, FieldReading>();
  let loadTypes = load && new Map<string, FieldReading['types']>();
  let loadStrategies: Map<string, FieldReading['strategy']> | undefined;
  let strategyOpenings: StrategyOpening[] | undefined;
  let activeOpeningLoads: Set<LoadProtection> | undefined;
  let terminalSources:
    | Map<string, NonNullable<FieldReading['terminalSource']>>
    | undefined;
  const expressions = new Map(
    input.blueprint.expressions.map((expression) => [
      expression.schemaPath,
      expression,
    ]),
  );
  const readAttachments: (() => ReturnType<typeof collectAttachments>)[] = [];
  const lineageAdvances: LineageAdvance[] = [];
  const instancesByPath = new Map<string, InstanceId>();
  const instancesBySlot = new Map<string, InstanceId>();
  const flagEvaluator = createFlagEvaluator(
    root.output,
    input.context,
    expressions,
    instancesByPath,
  );
  const pending: {
    field: ProjectedField;
    parent?: Omit<FieldReading, 'strategy'>;
    inheritedDemands: CreatedInstance['demands'];
    followsMaterialization?: boolean;
    canAllocate: boolean;
  }[] = [{ field: root, inheritedDemands: [], canAllocate: true }];
  const charged = new Set<string>();
  let nextInstance = input.nextInstance;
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
    instancesBySlot.set(source.slot, instance);
    if (field.isLive || !instancesByPath.has(field.pointer))
      instancesByPath.set(field.pointer, instance);
    const causes = [...current.inheritedDemands];
    const demand = demands?.get(source.slot);
    const followsMaterialization =
      current.followsMaterialization === true || demand !== undefined;
    if (demand && !charged.has(source.slot)) {
      const owner = instancesBySlot.get(demand.ownerSlot) ?? instance;
      const charge = {
        instance: owner,
        declaration: demand.declaration,
        schemaPath: demand.declaration,
      };
      const origin =
        typeof demand.origin === 'number'
          ? demand.origin
          : instancesBySlot.get(demand.origin);
      if (origin === undefined)
        throw new Error('Materialization origin has no allocated lifetime');
      const admitted = { count: demand.count, origin, volume: demand.volume };
      charged.add(source.slot);
      lineageAdvances.push({
        kind: 'charged',
        demand: charge,
        ...admitted,
      });
      causes.push({ ...charge, charge: admitted });
    }
    const origin = field.origin;
    const formulaOwner =
      origin && origin.pointer !== field.pointer
        ? instancesByPath.get(origin.pointer)
        : undefined;
    if (
      origin &&
      formulaOwner !== undefined &&
      !causes.some(
        (cause) =>
          cause.instance === formulaOwner &&
          cause.declaration === origin.declaration,
      )
    )
      causes.push({
        instance: formulaOwner,
        declaration: origin.declaration,
        schemaPath: origin.declaration,
      });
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
        instance: {
          source: selectedSource,
          replaces: field.transition?.previous.instance,
          demands: causes,
          writeOrdinals: input.provenance.flatMap((write) =>
            followsMaterialization || isWithinPath(write.path, source.path)
              ? [write.writeOrdinal]
              : [],
          ),
        },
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
    let attachments: ReturnType<typeof collectAttachments> | undefined;
    const getAttachments = () =>
      (attachments ??= collectAttachments(field, reading, expressions));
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
    const reading: Omit<FieldReading, 'strategy'> = {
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
      settings: readFieldSettings(
        field,
        solution.computed.get(source.slot),
        input.memory.get(instance)?.derivedKey,
      ),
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
      departure: readDepartureSettings(field, expressions),
      get injectDeclarations() {
        return getAttachments().injects.map(({ rule }) => rule.declaration);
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
      fields.set(
        instance,
        Object.assign(reading, { strategy: field.strategy }),
      );
      readAttachments.push(getAttachments);
    }
    const canAllocate =
      current.canAllocate &&
      !field.isDormantLayout &&
      canAllocateChildren(field);
    for (let index = field.children.length - 1; index >= 0; index--)
      pending.push({
        field: field.children[index],
        parent: reading,
        inheritedDemands: causes,
        followsMaterialization,
        canAllocate,
      });
  }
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
  // Closures and getters created here must never reference input. The shared
  // closure scope would let each field reading keep the previous solution alive.
  const getDefaults = createDefaultPlacesReader(
    root,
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
    loadProtection ?? load,
  );
  return {
    view: {
      context: input.context,
      output: root.output,
      fields,
      instancesBySlot,
      ...(loadTypes && { loadTypes }),
      ...(loadStrategies && { loadStrategies }),
      ...(strategyOpenings && { strategyOpenings }),
      ...(terminalSources && { terminalSources }),
      ...(loadProtection && { loadProtection }),
      get defaultPlaces() {
        return getDefaults().selected;
      },
      get latentDefaultPlaces() {
        return getDefaults().latent;
      },
      get defaultDependencies() {
        const { latent, heldLoadFormulaSlots } = getDefaults();
        return collectDefaultDependencies(
          solution,
          latent,
          heldLoadFormulaSlots,
        );
      },
      get injects() {
        return readAttachments.flatMap((read) => read().injects);
      },
      get resetInteraction() {
        return readAttachments.flatMap((read) => read().resets);
      },
    },
    lineageAdvances,
    nextInstance,
    instancesByPath,
    instancesBySlot,
    flagEvaluations: flagEvaluator.evaluations,
  };
};
