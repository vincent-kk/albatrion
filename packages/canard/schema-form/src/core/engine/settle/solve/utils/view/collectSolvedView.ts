import type { InstanceId, RuleInstance } from '../../../types/address';
import type { DeclarationEvaluation } from '../../../types/settlementFailure';
import type { SolveInput, SolveResult } from '../../../types/solve';
import type { FieldReading, SolvedView } from '../../../types/solvedState';
import { isWithinPath } from '../../../utils/readings/isWithinPath';
import { readOutput } from '../../../utils/readings/readOutput';
import type { EquationResult } from '../../types/equationResult';
import type { ProjectedField } from '../../types/projectedField';
import { accumulateSelectedTypes } from '../selection/accumulateSelectedTypes';
import { readStructuralTypes } from '../selection/readStructuralTypes';
import { canAllocateChildren } from './canAllocateChildren';
import { collectAttachments } from './collectAttachments';
import { collectDefaultDependencies } from './collectDefaultDependencies';
import { collectDefaultPlaces } from './collectDefaultPlaces';
import { createFlagEvaluator } from './createFlagEvaluator';
import { preferredArrayAllocations } from './preferredArrayAllocations';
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
    parent?: FieldReading;
    inheritedDemands: readonly RuleInstance[];
    followsMaterialization?: boolean;
    canAllocate: boolean;
  }[] = [{ field: root, inheritedDemands: [], canAllocate: true }];
  const charged = new Set<string>();
  const selectedFoldPositions = new Set<string>();
  let nextInstance = input.nextInstance;
  while (pending.length > 0) {
    const current = pending.pop();
    if (!current) break;
    const { field, parent } = current;
    const { source } = field;
    const existing = source.instance ?? instancesBySlot.get(source.slot);
    if (existing === undefined && !field.isLive && !current.canAllocate)
      continue;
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
      charged.add(source.slot);
      lineageAdvances.push({
        kind: 'charged',
        demand: charge,
        count: demand.count,
      });
      causes.push(charge);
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
    if (existing === undefined) {
      lineageAdvances.push({
        kind: 'created',
        instance: {
          source: { ...source, instance, parent: parent?.instance },
          demands: causes,
          writeOrdinals: input.provenance.flatMap((write) =>
            followsMaterialization || isWithinPath(write.path, source.path)
              ? [write.writeOrdinal]
              : [],
          ),
        },
      });
    }
    const fold = field.fold;
    if (field.isLive && fold && !selectedFoldPositions.has(fold.position)) {
      selectedFoldPositions.add(fold.position);
      if (fold.pendingInput)
        lineageAdvances.push({
          kind: 'bound',
          fromSlot: fold.pendingInput.slot,
          toSlot: source.slot,
          instance,
        });
      if (fold.current !== source.slot)
        lineageAdvances.push({
          kind: 'itemFold',
          previous: fold.current,
          slot: source.slot,
        });
    }
    if (
      field.isLive &&
      source.template !== field.template.id &&
      input.sources.has(source.slot) &&
      input.provenance.some(({ path }) => isWithinPath(path, source.path))
    )
      lineageAdvances.push({
        kind: 'selected',
        slot: source.slot,
        template: field.template.id,
      });
    let attachments: ReturnType<typeof collectAttachments> | undefined;
    const getAttachments = () =>
      (attachments ??= collectAttachments(field, reading, expressions));
    const activeGatedBranches = field.isLive
      ? readActiveGatedBranches(field.selected)
      : undefined;
    const sharing = field.isLive ? fields.get(instance) : undefined;
    const { types, hasTypeConflict } = accumulateSelectedTypes(sharing, field);
    const staticTemplate =
      sharing && hasTypeConflict && parent
        ? input.blueprint.nodes[parent.template].childEntries.find(
            ({ name }) => name === source.path.at(-1),
          )?.node
        : undefined;
    const template =
      staticTemplate ??
      (sharing ? input.blueprint.nodes[sharing.template] : field.template);
    const reading: FieldReading = {
      instance,
      slot: source.slot,
      template: template.id,
      parent: parent?.instance,
      path: source.path,
      types: sharing && hasTypeConflict ? readStructuralTypes(template) : types,
      ...((sharing || field.hasCombinedTypes) && { hasCombinedTypes: true }),
      ...(hasTypeConflict && { hasTypeConflict: true }),
      ...(field.array && { isArrayBranch: true }),
      ...(field.isRequired ? { isRequired: true } : {}),
      ...(field.hasSplitLayout && {
        hasSplitLayout: true,
        layoutSource: field.held,
      }),
      rank: field.rank,
      selectedDeclarationIds: [
        ...(sharing?.selectedDeclarationIds ?? []),
        ...field.selected.map(({ id }) => id),
      ],
      ...(activeGatedBranches && { activeGatedBranches }),
      settings: readFieldSettings(field),
      value: field.value,
      localOutput: field.output,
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
      fields.set(instance, reading);
      readAttachments.push(getAttachments);
    }
    const available = preferredArrayAllocations(field.children);
    const mayAllocate = current.canAllocate && canAllocateChildren(field);
    for (let index = field.children.length - 1; index >= 0; index--) {
      const child = field.children[index];
      const item = child.source.path.at(-1);
      pending.push({
        field: child,
        parent: reading,
        inheritedDemands: causes,
        followsMaterialization,
        canAllocate:
          mayAllocate &&
          (typeof item !== 'number' || available.get(item) === child),
      });
    }
  }
  let defaults: ReturnType<typeof collectDefaultPlaces> | undefined;
  const getDefaults = () =>
    (defaults ??= collectDefaultPlaces(root, instancesBySlot, load));
  return {
    view: {
      context: input.context,
      output: root.output,
      fields,
      get defaultPlaces() {
        return getDefaults().selected;
      },
      get latentDefaultPlaces() {
        return getDefaults().latent;
      },
      get defaultDependencies() {
        return collectDefaultDependencies(solution, getDefaults().latent);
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
