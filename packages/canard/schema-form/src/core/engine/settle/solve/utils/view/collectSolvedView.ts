import type { InstanceId, RuleInstance } from '../../../types/address';
import type { SolveInput, SolveResult } from '../../../types/solve';
import type { FieldReading, SolvedView } from '../../../types/solvedState';
import type { ProjectedField } from '../../types/projectedField';
import type { RecursiveDemand } from '../../types/recursiveDemand';
import { readOutput } from '../projection/readOutput';
import { isWithinPath } from '../source/isWithinPath';

/** Ordered allocation and charge facts returned with a completed solution. */
type LineageAdvance = Extract<
  SolveResult,
  { kind: 'solved' }
>['lineageAdvances'][number];

/**
 * Attach canonical identities and metadata to the projected tree.
 * @param input - Incoming instance supply and working form context
 * @param root - Complete projected tree with admitted and latent fields
 * @param demands - Deferred recursive requests spent before allocating their children
 * @returns Published solution and canonical allocation facts
 */
export const collectSolvedView = (
  input: SolveInput,
  root: ProjectedField,
  demands?: ReadonlyMap<string, RecursiveDemand>,
): {
  view: SolvedView;
  lineageAdvances: readonly LineageAdvance[];
  nextInstance: InstanceId;
  instancesByPath: ReadonlyMap<string, InstanceId>;
  instancesBySlot: ReadonlyMap<string, InstanceId>;
} => {
  const fields = new Map<InstanceId, FieldReading>();
  const lineageAdvances: LineageAdvance[] = [];
  const instancesByPath = new Map<string, InstanceId>();
  const instancesBySlot = new Map<string, InstanceId>();
  const pending: {
    field: ProjectedField;
    parent?: FieldReading;
    inheritedDemands: readonly RuleInstance[];
  }[] = [{ field: root, inheritedDemands: [] }];
  const charged = new Set<string>();
  let nextInstance = input.nextInstance;
  while (pending.length > 0) {
    const current = pending.pop();
    if (!current) break;
    const { field, parent } = current;
    const { source } = field;
    const existing = source.instance ?? instancesBySlot.get(source.slot);
    const instance = existing ?? nextInstance++;
    instancesBySlot.set(source.slot, instance);
    if (field.isLive || !instancesByPath.has(field.pointer))
      instancesByPath.set(field.pointer, instance);
    const causes = [...current.inheritedDemands];
    const demand = demands?.get(source.slot);
    if (demand && !charged.has(source.slot)) {
      const owner = instancesBySlot.get(demand.ownerSlot) ?? instance;
      const charge = {
        instance: owner,
        declaration: demand.declaration,
        schemaPath: demand.declaration,
      };
      charged.add(source.slot);
      lineageAdvances.push({ kind: 'charged', demand: charge });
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
            isWithinPath(write.path, source.path) ? [write.writeOrdinal] : [],
          ),
        },
      });
    }
    const reading: FieldReading = {
      instance,
      parent: parent?.instance,
      path: source.path,
      types: field.types,
      ...(field.hasTypeConflict ? { hasTypeConflict: true } : {}),
      selectedDeclarations: field.selected.map(({ schemaPath }) => schemaPath),
      value: field.value,
      output:
        field.template.kind === 'virtual'
          ? undefined
          : readOutput(root.output, field.pointer),
      departure: { hasOwnSetting: false, declaration: field.schemaPath },
      injectDeclarations: [],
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
    if (field.isLive) fields.set(instance, reading);
    for (let index = field.children.length - 1; index >= 0; index--) {
      pending.push({
        field: field.children[index],
        parent: reading,
        inheritedDemands: causes,
      });
    }
  }
  return {
    view: {
      context: input.context,
      output: root.output,
      fields,
      defaultPlaces: [],
      latentDefaultPlaces: [],
      defaultDependencies: [],
      injects: [],
      resetInteraction: [],
    },
    lineageAdvances,
    nextInstance,
    instancesByPath,
    instancesBySlot,
  };
};
