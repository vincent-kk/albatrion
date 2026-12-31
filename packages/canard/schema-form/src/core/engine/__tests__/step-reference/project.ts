import { hasOwnProperty } from '@winglet/common-utils/lib';

import { append } from './append';
import { arrayItemTemplate } from './arrayItemTemplate';
import { canonicalValue } from './canonicalValue';
import { everyKind } from './everyKind';
import { orderReferenceSettings } from './compileSchema/collectSchemaDeclarations';
import { applyReferenceMetadata, conjoinSelectedConstraints } from './conjoinSelectedConstraints';
import { hasUnionLayoutChildren } from './hasUnionLayoutChildren';
import { isArrayTemplate } from './isArrayTemplate';
import { isMisfitSource } from './isMisfitSource';
import { isRecord } from './isRecord';
import { keptSource } from './keptSource';
import { projectOutput } from './projectOutput';
import { readInput } from './readInput';
import { readNodeType } from './readNodeType';
import { readStaticAddressKinds } from './readStaticAddressKinds';
import { selectedContainer } from './selectedContainer';
import { statesAlternatives } from './statesAlternatives';
import type { OpeningSource } from './settleInput/openingSource';
import { readSuppliedSource } from './settleInput/solveOccurrenceLayout/readSuppliedSource';
import type {
  Facets,
  Field,
  Key,
  Kind,
  MaterializationDemand,
  Reading,
  Schema,
  Slot,
  Template,
  Value,
} from './types';

/** Contribution evaluated by a gate, in field-value form. */
export interface Contribution {
  /** Target occurrence ID. */
  instance: number;
  /** Authored order of the contribution, shared by its concrete occurrences. */
  order: number;
  /** Facets supplied when the gate selected this branch. */
  facets: Facets;
  /** Selected liveness, when the declaration sets it. */
  isLive?: boolean;
  /** Authored authority for granting participation. */
  admission?: MaterializationDemand;
}

/** A selected formula's current value on one field. */
export interface Computed {
  /** Evaluated declaration and dependency tuple. */
  key: Key;
  /** Formula result or held value. */
  value: Value;
  /** Whether the formula supplies a base for this object's children. */
  isFormula: boolean;
  /** A failed evaluation preserves the held value and comparison key. */
  didThrow?: true;
}

/** Gate and formula slots owned by a single Solve. */
export interface Effects {
  /** A gate can emit multiple contributions in its declaration order. */
  gates: Map<number, Contribution[]>;
  /** Indexed by runtime declaration ordinal, distinct at different item positions. */
  computed: Map<number, { instance: number; result: Computed }>;
  /** Initial participation while a direct predicate has no contribution. */
  undecidedDirectStartsLive?: boolean;
}

/** Read and selection channels of one working snapshot. */
export interface Projection {
  /** Addressed readings, including inactive slots. */
  readings: Map<string, Reading>;
  /** Readings for storage occurrences, including latent children at a shared address. */
  bySlot: Map<number, Reading>;
  /** Private descendant readings used only while composing a closing branch. */
  closingChildren: Map<number, Reading>;
  /** The ordinary branch outputs available to rules inside a closing subtree. */
  closingOutputs: Map<number, Value>;
  /** Opaque source installations staged for the selected checkpoint. */
  terminalSources: Map<number, Value>;
  /** Selected facets keyed by instance. */
  selected: Map<number, Facets>;
  /** Latest value of the selected formula, if evaluated. */
  computed: Map<number, Computed>;
  /** Source beneath the field's own derived overlay. */
  base: Map<number, Value>;
  /** Own live sources, independent of acceptance, child composition and output masks. */
  raw: Map<number, Value>;
  /** Lengths admitted by this Solve, including formula-provided shape. */
  arraySizes: Map<number, number>;
  /** Selected declarations supplying provisional shape, keyed by slot. */
  shapeDemands: Map<number, MaterializationDemand>;
}

/** Source provenance and earlier payloads from the same settlement. */
export interface ClosingInputs {
  /** Effective replacements made before this Solve. */
  supplied: WeakMap<Slot, 'whole' | 'descendant'>;
  /** The write layer's exact payloads before split storage interpretation. */
  replacements?: WeakMap<Slot, Value>;
  /** Whole portions distributed in this Solve, before splitting into child slots. */
  openingSources?: WeakMap<Slot, Value>;
  /** Terminal payloads chosen by the preceding successful Solve, if any. */
  previous?: ReadonlyMap<number, Value>;
  /** Terminal sources whose working branch has been distributed. */
  openings?: ReadonlyMap<number, OpeningSource>;
}

/** An authored type contribution and its position in the selected stack. */
interface TypedLayout {
  order: number;
  types: Kind[];
  schemaPath: string;
  /** Whether this declaration can narrow the types of an earlier one. */
  hasDeclaredType: boolean;
}

/**
 * Decide whether the eligible declaration contributes facets at its address.
 * @param scope - Declaration's role in a plain disjunction or discriminator.
 * @param shapeCount - Actual selected structural declarations, excluding tag copies.
 * @returns Whether the declaration participates in the selected schema.
 */
function suppliesFacets(scope: Facets['scope'], shapeCount: number): boolean {
  if (scope === 'admission-only') return false;
  return (
    (scope !== 'sole-shape' && scope !== 'sole-overlay') || shapeCount === 1
  );
}

/**
 * Materialize the readings of a working Solve configuration.
 * @param fields - Runtime tree in parent-first order.
 * @param effects - Current gate and derived registers.
 * @param closing - Settlement-local inputs for selecting an opaque source.
 * @returns Solved or provisional readings without updating any source.
 */
export function project(
  fields: Field[],
  effects: Effects,
  closing?: ClosingInputs,
): Projection {
  const selected = new Map<number, Facets>();
  const settingContributions = new Map<number, [number, Facets][]>();
  const schemaContributions = new Map<number, [number, Schema][]>();
  const terminalStatements = new Set<number>();
  const branchStatements = new Set<number>();
  const templates = new Map(
    fields.map(({ slot, template }) => [slot.id, template]),
  );
  const layouts = new Map<number, TypedLayout>();
  const typeContributions = new Map<number, TypedLayout[]>();
  const typeConflicts = new Map<number, string>();
  const lives = new Map<number, boolean>();
  const admissions = new Map<number, MaterializationDemand>();
  const gates = [...effects.gates].sort(([left], [right]) => left - right);
  let referenceTargets: Set<number> | undefined;
  const shapeCounts = new Map<number, number>();
  for (const { slot, template } of fields)
    if (template.isBase && template.base.scope !== 'admission-only')
      shapeCounts.set(slot.id, 1);
  for (const [, contributions] of gates)
    for (const { instance, facets } of contributions) {
      if (facets.scope === 'shape' || facets.scope === 'sole-shape')
        shapeCounts.set(instance, (shapeCounts.get(instance) ?? 0) + 1);
      if (facets.referencePriority) (referenceTargets ??= new Set()).add(instance);
    }
  /** Fields to which a declared type applies, also of a declaration that gives no setting. */
  const restricted = new Set<number>();
  /** The types that always apply to a field. */
  const fixedTypes = new Map<number, Kind[]>();
  for (const field of fields) {
    const { base: authoredBase, baseOrder, schemaPath } = field.template;
    if (field.template.fixedTypes) fixedTypes.set(field.slot.id, field.template.fixedTypes);
    const hasBaseFacets = suppliesFacets(
      authoredBase.scope,
      shapeCounts.get(field.slot.id) ?? 0,
    );
    const { scope: _scope, referencePriority: _referencePriority, ...base } = hasBaseFacets
      ? authoredBase
      : { schema: {}, scope: undefined };
    selected.set(field.slot.id, {
      ...(field.template.isBase &&
        hasBaseFacets && { schema: field.template.schema }),
      ...base,
    });
    if (authoredBase.types && hasOwnProperty(field.template.schema, 'type')) restricted.add(field.slot.id);
    if (hasBaseFacets && referenceTargets?.has(field.slot.id)) settingContributions.set(field.slot.id, [[baseOrder ?? -1, authoredBase]]);
    if (base.strategyStatement === 'terminal')
      terminalStatements.add(field.slot.id);
    if (base.strategyStatement === 'branch')
      branchStatements.add(field.slot.id);
    if (base.types && baseOrder !== undefined)
      typeContributions.set(field.slot.id, [
        {
          types: base.types,
          order: baseOrder,
          schemaPath,
          hasDeclaredType: hasOwnProperty(field.template.schema, 'type'),
        },
      ]);
    lives.set(
      field.slot.id,
      field.template.isBase &&
        (!field.template.active || effects.undecidedDirectStartsLive === true),
    );
  }
  for (const [, contributions] of gates) {
    for (const {
      instance,
      order,
      facets,
      isLive,
      admission,
    } of contributions) {
      if (isLive !== undefined) lives.set(instance, isLive);
      if (admission) admissions.set(instance, admission);
      if (facets.types && hasOwnProperty(facets.schema ?? {}, 'type')) restricted.add(instance);
      if (!suppliesFacets(facets.scope, shapeCounts.get(instance) ?? 0))
        continue;
      const target = selected.get(instance);
      if (target) {
        if (referenceTargets?.has(instance)) {
          const candidates = settingContributions.get(instance);
          if (candidates) candidates.push([order, facets]);
          else settingContributions.set(instance, [[order, facets]]);
        }
        const {
          handlers,
          interactionRules,
          flags,
          types,
          schema,
          typeSchemaPath,
          strategyStatement,
          scope: _scope,
          referencePriority: _referencePriority,
          ...settings
        } = facets;
        if (strategyStatement === 'terminal') terminalStatements.add(instance);
        if (strategyStatement === 'branch') branchStatements.add(instance);
        if (types && typeSchemaPath) {
          const contribution = {
            types,
            order,
            schemaPath: typeSchemaPath,
            hasDeclaredType:
              schema !== undefined && hasOwnProperty(schema, 'type'),
          };
          const contributions = typeContributions.get(instance);
          if (contributions) contributions.push(contribution);
          else typeContributions.set(instance, [contribution]);
        }
        const template = templates.get(instance);
        Object.assign(
          target,
          template && order < (template.baseOrder ?? -1)
            ? Object.fromEntries(
                Object.entries(settings).filter(
                  ([name]) => !hasOwnProperty(template.base, name),
                ),
              )
            : settings,
        );
        if (schema) {
          const contributions =
            schemaContributions.get(instance) ??
            (target.schema ? [[template?.baseOrder ?? -1, target.schema]] : []);
          contributions.push([order, schema]);
          schemaContributions.set(instance, contributions);
          const controls = asRecord(schema.controls);
          const options = asRecord(schema.options);
          const merged = {
            ...target.schema,
            ...schema,
            ...(controls === undefined
              ? {}
              : {
                  controls: {
                    ...asRecord(target.schema?.controls),
                    ...controls,
                  },
                }),
            ...(options === undefined
              ? {}
              : {
                  options: {
                    ...asRecord(target.schema?.options),
                    ...options,
                  },
                }),
          };
          target.schema = merged;
        }
        if (handlers)
          target.handlers = [...(target.handlers ?? []), ...handlers];
        if (interactionRules)
          target.interactionRules = [
            ...(target.interactionRules ?? []),
            ...interactionRules,
          ];
        if (flags) target.flags = [...(target.flags ?? []), ...flags];
      }
    }
  }
  for (const [instance, candidates] of settingContributions) {
    if (!candidates.some(([, facets]) => facets.referencePriority !== undefined)) continue;
    const authored = candidates.sort(([left], [right]) => left - right);
    const ordered = orderReferenceSettings(authored, ([, facets]) => facets.referencePriority);
    const target = selected.get(instance);
    if (!target || ordered === authored) continue;
    for (const [, facets] of ordered) {
      const { scope, strategyStatement, types, typeSchemaPath, nullable, schema,
        watch, flags, handlers, interactionRules, referencePriority, ...settings } = facets;
      Object.assign(target, settings);
    }
    if (target.schema)
      target.schema = applyReferenceMetadata(
        target.schema,
        authored.flatMap(([, { schema }]) => schema ? [schema] : []),
        ordered.flatMap(([, { schema }]) => schema ? [schema] : []),
      );
  }
  for (const [instance, contributions] of schemaContributions) {
    const facets = selected.get(instance);
    if (!facets?.schema) continue;
    const ordered = contributions.sort(([left], [right]) => left - right);
    facets.schema = conjoinSelectedConstraints(
      facets.schema,
      ordered.map(([, schema]) => schema),
    );
  }
  for (const [instance, contributions] of typeContributions) {
    const target = selected.get(instance);
    if (!target) continue;
    contributions.sort((left, right) => left.order - right.order);
    const declared = contributions.filter(({ hasDeclaredType }) => hasDeclaredType);
    // Kinds that literals or a structure imply give the field its node and narrow nothing. A type that applies and has none of
    // them gives another node, which can show the value.
    const [implied] = contributions;
    const [first = implied, ...later] = declared;
    const fixed = fixedTypes.get(instance);
    const isExcluded =
      fixed !== undefined &&
      !intersectTypes(implied.types, fixed).some((type) => type !== 'null');
    const excluding = implied.hasDeclaredType
      ? undefined
      : declared.find(
          ({ types }) =>
            !intersectTypes(implied.types, types).some((type) => type !== 'null'),
        );
    layouts.set(instance, isExcluded ? first : (excluding ?? implied));
    target.types = first.types;
    for (const { types, schemaPath } of later) {
      target.types = intersectTypes(target.types, types);
      if (target.types.length === 0) {
        typeConflicts.set(instance, schemaPath);
        break;
      }
    }
  }
  const projection: Projection = {
    readings: new Map(),
    bySlot: new Map(),
    closingChildren: new Map(),
    closingOutputs: new Map(),
    terminalSources: new Map(),
    selected,
    computed: new Map(),
    base: new Map(),
    raw: new Map(),
    arraySizes: new Map(),
    shapeDemands: new Map(),
  };
  const localPayloads = new Map<number, Value>();
  for (const { instance, result } of effects.computed.values()) {
    if (selected.get(instance)?.derived?.order === result.key.declaration)
      projection.computed.set(instance, result);
  }
  const root = fields[0];
  if (root) visit(root, true);
  for (const field of fields) {
    const reading = projection.bySlot.get(field.slot.id);
    if (
      !field.template.virtualMembers ||
      !field.parent ||
      reading !== projection.readings.get(field.path)
    )
      continue;
    if (!reading?.isLive) continue;
    const owner = field.parent.path;
    reading.value = field.template.virtualMembers.map((member) => {
      const constituent = projection.readings.get(append(owner, member));
      return constituent?.isLive ? constituent.value : undefined;
    });
  }
  return projection;

  /**
   * Read a subtree after combining ancestor liveness and derived bases.
   * @param field - Slot being read.
   * @param admitted - Liveness of the enclosing structure.
   * @param inherited - Base supplied by an ancestor's derived object.
   * @param inClosure - Whether the parent is composing a private branch payload.
   * @returns Reading used when the parent assembles its own value.
   */
  function visit(
    field: Field,
    admitted: boolean,
    inherited?: { value: Value; demand?: MaterializationDemand },
    inClosure = false,
  ): Reading {
    const { id } = field.slot;
    const facets = selected.get(id) ?? {};
    const layout = layouts.get(id);
    const hasArray = isArrayTemplate(field.template);
    const hasObject =
      field.template.properties.size > 0 ||
      isRecord(field.template.schema.properties);
    const fixed = field.template.prefixItems?.length ?? 0;
    const hasTypeConflict = facets.types?.length === 0;
    const types =
      (hasTypeConflict && layout ? layout.types : facets.types) ??
      readStaticAddressKinds(field.template);
    const nodeType = field.template.virtualMembers
      ? 'virtual'
      : readNodeType(layout?.types ?? types);
    const canBranch =
      nodeType === 'object' ||
      nodeType === 'array' ||
      (nodeType === 'union' &&
        hasUnionLayoutChildren(
          field.template,
          layout?.types ?? types,
          layout?.schemaPath,
        ));
    // A field without children shows any value as it came until a declared type applies. Unconditional alternatives are declared types.
    const accepts =
      restricted.has(id) || canBranch || hasTypeConflict || statesAlternatives(field.template)
        ? types
        : everyKind;
    const isLive = admitted && (lives.get(id) ?? false);
    const keptStrategy =
      field.slot.lastStrategy ??
      (field.template.isTerminal ? 'terminal' : undefined);
    const isTerminal = isLive
      ? nodeType !== 'virtual' &&
        (!canBranch ||
          field.template.isTerminal === true ||
          (terminalStatements.has(id) && !branchStatements.has(id)))
      : keptStrategy === 'terminal';
    const opening = closing?.openings?.get(id);
    const needsChildSlots =
      isLive &&
      !isTerminal &&
      field.slot.isOpaque &&
      field.slot.nodeType === nodeType;
    const stagesTerminal =
      isLive &&
      isTerminal &&
      !field.template.isTerminal &&
      !field.slot.isOpaque &&
      (canBranch || field.slot.lastStrategy === 'branch');
    const hasEntrySource =
      stagesTerminal && closing?.openingSources?.has(field.slot);
    const hasWholeWrite =
      stagesTerminal &&
      (closing?.replacements?.has(field.slot) ??
        closing?.supplied.get(field.slot) === 'whole');
    const reusesPayload =
      stagesTerminal && !hasWholeWrite && closing?.previous?.has(id);
    const isClosing =
      stagesTerminal &&
      !hasEntrySource &&
      !hasWholeWrite &&
      !reusesPayload &&
      field.slot.nodeType === nodeType &&
      field.slot.lastStrategy === 'branch';
    const readsBranch = (!isTerminal || isClosing) && !needsChildSlots;
    const composesPayload = inClosure || isClosing;
    const kind = isLive ? selectedContainer(types) : undefined;
    const emptyArray =
      types.includes('array') &&
      types.every((type) => type === 'array' || type === 'null');
    const held =
      hasWholeWrite && closing
        ? closing.replacements
          ? closing.replacements.get(field.slot)
          : readSuppliedSource(field.slot, closing.supplied)
        : hasEntrySource
          ? closing?.openingSources?.get(field.slot)
          : reusesPayload
            ? closing?.previous?.get(id)
            : opening && (isTerminal || !isLive)
              ? opening.terminalSource
              : keptSource(field.slot, isTerminal && !isClosing);
    const installed =
      isLive && kind ? keptSource(field.slot, isTerminal && !isClosing) : held;
    const base = inherited ? inherited.value : held;
    projection.base.set(id, base);
    const derived = isLive ? projection.computed.get(id) : undefined;
    const input = derived ? derived.value : base;
    const acceptsObject =
      types.includes('object') &&
      (hasObject ||
        types.every((type) => type === 'object' || type === 'null'));
    const acceptsArray = types.includes('array') && hasArray;
    const accepted = readInput(input, accepts);
    let value = accepted;
    const object = isRecord(value) ? value : undefined;
    const array = Array.isArray(value) ? value : undefined;
    const fitsObject = value === undefined || object !== undefined;
    const fitsArray = value === undefined || array !== undefined;
    const readsObject = readsBranch && acceptsObject && fitsObject;
    const readsItems = readsBranch && acceptsArray && fitsArray && !readsObject;
    const isDerivedBase =
      derived?.isFormula === true || inherited !== undefined;
    const formulaDemand = derived?.isFormula
      ? {
          declaration: derived.key.declaration,
          schemaPath:
            facets.derived?.expression.schemaPath ?? field.template.schemaPath,
        }
      : inherited?.demand;
    const demand =
      (acceptsObject && object !== undefined) ||
      (acceptsArray && array !== undefined)
        ? (formulaDemand ?? admissions.get(id))
        : admissions.get(id);
    if (isLive && readsBranch && demand)
      projection.shapeDemands.set(id, demand);
    // decisions.md: “The length of an array is the array's”.
    const count = acceptsArray ? (array?.length ?? 0) : 0;
    if (isLive && readsItems) projection.arraySizes.set(id, count);
    const reading: Reading = {
      instance: field.slot.instance,
      isLive,
      nodeType,
      ...(isLive
        ? { strategy: isTerminal ? 'terminal' : 'branch' }
        : keptStrategy && { keptStrategy }),
      types,
      accepts,
      ...(hasTypeConflict
        ? { hasTypeConflict, typeConflictSchemaPath: typeConflicts.get(id) }
        : {}),
      omitEmpty: facets.omitEmpty,
      omitTrailingEmpty: facets.omitTrailingEmpty,
      value: undefined,
      output: undefined,
      keptSource: installed,
      handlers: isLive
        ? facets.handlers?.map(({ order }) => order).sort((left, right) => left - right)
        : undefined,
    };
    if (inClosure) projection.closingChildren.set(id, reading);
    else {
      projection.bySlot.set(id, reading);
      const addressed = projection.readings.get(field.path);
      if (!addressed || isLive || (admitted && !addressed.isLive))
        projection.readings.set(field.path, reading);
    }
    const children = !readsBranch
      ? []
      : field.children.map((child) => {
          const childAdmitted =
            child.itemIndex === undefined
              ? readsObject
              : readsItems && child.itemIndex < Math.max(fixed, count);
          const childValue =
            child.itemIndex === undefined
              ? object?.[child.name]
              : array?.[child.itemIndex];
          return visit(
            child,
            isLive && childAdmitted,
            isDerivedBase
              ? { value: childValue, demand: formulaDemand }
              : undefined,
            composesPayload,
          );
        });
    if (field.template.virtualMembers) return reading;
    let output = value;
    let payload = value;
    if (readsObject) {
      const extras = object
        ? Object.entries(object).filter(
            ([name]) => !field.template.properties.has(name),
          )
        : [];
      const outputs = [...extras];
      const entries = composesPayload ? [...extras] : undefined;
      for (const [index, child] of children.entries()) {
        const { name, itemIndex, slot } = field.children[index];
        if (itemIndex === undefined && child.output !== undefined)
          outputs.push([name, child.output]);
        if (entries && itemIndex === undefined && child.isLive) {
          const local = localPayloads.get(slot.id);
          if (local !== undefined) entries.push([name, local]);
        }
      }
      value = output = Object.fromEntries(outputs);
      if (entries) payload = Object.fromEntries(entries);
    } else if (readsItems) {
      const items = new Map<number, Reading>();
      const locals = composesPayload ? new Map<number, Value>() : undefined;
      let outputCount = count;
      for (const [index, child] of field.children.entries()) {
        if (child.itemIndex === undefined) continue;
        const item = children[index];
        items.set(child.itemIndex, item);
        if (item.isLive)
          locals?.set(child.itemIndex, localPayloads.get(child.slot.id));
        if (item.output !== undefined)
          outputCount = Math.max(outputCount, child.itemIndex + 1);
      }
      value = output = Array.from({ length: outputCount }, (_, index) => {
        const child = items.get(index);
        if (!child) {
          const source = array?.[index];
          return arrayItemTemplate(field.template, index)
            ? (source ?? null)
            : source;
        }
        return child.output === undefined
          ? emptyPosition(
              child.types,
              child.isLive
                ? undefined
                : arrayItemTemplate(field.template, index)?.inactiveItemKind,
            )
          : child.output;
      });
      if (locals)
        payload = Array.from({ length: outputCount }, (_, index) => {
          const child = items.get(index);
          const template = arrayItemTemplate(field.template, index);
          const local = child
            ? locals.get(index)
            : template
              ? undefined
              : array?.[index];
          return local === undefined
            ? emptyPosition(
                child?.types ?? [],
                child?.isLive ? undefined : template?.inactiveItemKind,
              )
            : local;
        });
    } else if (readsBranch && value === undefined && emptyArray) {
      value = output = [];
      payload = value;
    }
    // A form that was given what it cannot read, or whose data was taken away, has no value until a field below it gives one.
    if (
      !field.parent &&
      (input !== undefined || field.slot.wasGiven) &&
      accepted === undefined &&
      value !== undefined &&
      Object.keys(Object(value)).length === 0
    )
      value = output = payload = undefined;
    if (isClosing)
      projection.closingOutputs.set(
        id,
        projectOutput(output, facets, !field.parent),
      );
    if (stagesTerminal) {
      const source = isClosing ? canonicalValue(payload) : input;
      projection.terminalSources.set(id, source);
      reading.keptSource = source;
      value = output = readInput(source, accepts);
      payload = value;
    }
    if (opening && !isLive)
      projection.terminalSources.set(id, opening.terminalSource);
    const misfitSource = stagesTerminal
      ? reading.keptSource
      : inherited || derived
        ? input
        : installed;
    if (
      isLive &&
      !field.template.virtualMembers &&
      isMisfitSource(
        misfitSource,
        misfitSource === input ? accepted : readInput(misfitSource, accepts),
        accepts,
        field.itemIndex !== undefined,
      )
    )
      reading.isMisfit = true;
    if (composesPayload) localPayloads.set(id, payload);
    reading.value = isLive ? canonicalValue(value) : undefined;
    reading.output = isLive
      ? canonicalValue(
          projectOutput(
            output,
            isTerminal ? { ...facets, omitTrailingEmpty: false } : facets,
            !field.parent,
          ),
        )
      : undefined;
    if (isLive)
      projection.raw.set(
        id,
        stagesTerminal
          ? reading.keptSource
          : inherited || derived
            ? input
            : // A union narrows its types inside one node and reads its source. A node of one type reads what that takes.
              canBranch || nodeType === 'union'
              ? field.slot.raw
              : accepted,
      );
    if (isLive && !isTerminal && readsItems && Array.isArray(output)) {
      const length = Array.isArray(reading.output) ? reading.output.length : 0;
      for (const [index, fieldChild] of field.children.entries()) {
        const { itemIndex } = fieldChild;
        if (itemIndex === undefined) continue;
        if (itemIndex >= length) suppressOutput(fieldChild);
        else if (
          children[index].output === undefined &&
          Array.isArray(reading.output)
        )
          children[index].output = reading.output[itemIndex];
      }
    }
    if (isLive && !isTerminal && reading.output === undefined)
      for (const child of field.children) suppressOutput(child);
    return reading;
  }

  /**
   * Hide a projected subtree removed by a container's output options.
   * @param field - Root of the suppressed subtree.
   */
  function suppressOutput(field: Field): void {
    const reading =
      projection.bySlot.get(field.slot.id) ??
      projection.closingChildren.get(field.slot.id);
    if (reading) reading.output = undefined;
    for (const child of field.children) suppressOutput(child);
  }
}

/**
 * Supply the empty value of the selected kind for a position that still exists.
 * @param types - Current allowed kinds of the item.
 * @param inactiveKind - First authored candidate's kind when no candidate is live.
 * @returns Empty container for an unambiguous container type, or null.
 */
function emptyPosition(
  types: readonly Kind[],
  inactiveKind: Template['inactiveItemKind'],
): Value {
  const kinds = types.filter((type) => type !== 'null');
  const kind = inactiveKind ?? (kinds.length === 1 ? kinds[0] : 'leaf');
  if (kind === 'object') return {};
  if (kind === 'array') return [];
  return null;
}

/**
 * Conjoin two accepted type lists in the original type order.
 * @param left - Accumulated accepted types.
 * @param right - Another active declaration's accepted types.
 * @returns Distinct shared kinds, considering integers a subset of numbers.
 */
function intersectTypes(left: Kind[], right: Kind[]): Kind[] {
  return [
    ...new Set(
      left.flatMap<Kind>((kind) => {
        if (right.includes(kind)) return [kind];
        if (
          (kind === 'number' && right.includes('integer')) ||
          (kind === 'integer' && right.includes('number'))
        )
          return ['integer'];
        return [];
      }),
    ),
  ];
}

/**
 * Use an authored option or controls record as object-spread input.
 * @param value - The keyword's authored value.
 * @returns The record, if the keyword holds one.
 */
function asRecord(value: Value) {
  return isRecord(value) ? value : undefined;
}
