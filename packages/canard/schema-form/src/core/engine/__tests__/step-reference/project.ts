import { append } from './append';
import { canonicalValue } from './canonicalValue';
import { isArrayLeaf } from './isArrayLeaf';
import { isArrayTemplate } from './isArrayTemplate';
import { isRecord } from './isRecord';
import { keptSource } from './keptSource';
import { projectOutput } from './projectOutput';
import { readInput } from './readInput';
import type {
  Facets,
  Field,
  Key,
  Kind,
  MaterializationDemand,
  Reading,
  Value,
} from './types';

/** Contribution evaluated by a gate, in field-value form. */
export interface Contribution {
  /** Target occurrence ID. */
  instance: number;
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
  /** Selected facets keyed by instance. */
  selected: Map<number, Facets>;
  /** Latest value of the selected formula, if evaluated. */
  computed: Map<number, Computed>;
  /** Source beneath the field's own derived overlay. */
  base: Map<number, Value>;
  /** Live inputs before type interpretation, with output options applied to visibility. */
  raw: Map<number, Value>;
  /** Lengths admitted by this Solve, including formula-provided shape. */
  arraySizes: Map<number, number>;
  /** Selected declarations supplying provisional shape, keyed by slot. */
  shapeDemands: Map<number, MaterializationDemand>;
  /** Addresses of source-less tuple views at this layout. */
  virtualPaths: Set<string>;
}

/** Unconstrained schema admits each JSON kind. */
const allKinds: readonly Kind[] = [
  'object',
  'array',
  'string',
  'number',
  'integer',
  'boolean',
  'null',
];

/**
 * Materialize the readings of a working Solve configuration.
 * @param fields - Runtime tree in parent-first order.
 * @param effects - Current gate and derived registers.
 * @returns Solved or provisional readings without updating any source.
 */
export function project(fields: Field[], effects: Effects): Projection {
  const selected = new Map<number, Facets>();
  const lives = new Map<number, boolean>();
  const admissions = new Map<number, MaterializationDemand>();
  for (const field of fields) {
    selected.set(field.slot.id, {
      ...field.template.base,
      schema: field.template.schema,
    });
    lives.set(
      field.slot.id,
      field.template.isBase &&
        (!field.template.active || effects.undecidedDirectStartsLive === true),
    );
  }
  const gates = [...effects.gates].sort(([left], [right]) => left - right);
  for (const [, contributions] of gates) {
    for (const { instance, facets, isLive, admission } of contributions) {
      const target = selected.get(instance);
      if (target) {
        const {
          handlers,
          interactionRules,
          types,
          schema,
          defaultOrder,
          defaultValue,
          derived,
          ...settings
        } = facets;
        if (types)
          target.types = target.types
            ? intersectTypes(target.types, types)
            : types;
        Object.assign(target, settings);
        if (derived && derived.order > (target.derived?.order ?? -1))
          target.derived = derived;
        if (
          defaultOrder !== undefined &&
          defaultOrder > (target.defaultOrder ?? -1)
        ) {
          target.defaultOrder = defaultOrder;
          target.defaultValue = defaultValue;
        }
        if (schema) {
          const controls = asRecord(schema.controls);
          const options = asRecord(schema.options);
          target.schema = {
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
        }
        if (handlers)
          target.handlers = [...(target.handlers ?? []), ...handlers];
        if (interactionRules)
          target.interactionRules = [
            ...(target.interactionRules ?? []),
            ...interactionRules,
          ];
      }
      if (isLive !== undefined) lives.set(instance, isLive);
      if (admission) admissions.set(instance, admission);
    }
  }
  const projection: Projection = {
    readings: new Map(),
    selected,
    computed: new Map(),
    base: new Map(),
    raw: new Map(),
    arraySizes: new Map(),
    shapeDemands: new Map(),
    virtualPaths: new Set(),
  };
  for (const { instance, result } of effects.computed.values()) {
    if (selected.get(instance)?.derived?.order === result.key.declaration)
      projection.computed.set(instance, result);
  }
  const root = fields[0];
  if (root) visit(root, true);
  for (const field of fields) {
    const reading = projection.readings.get(field.path);
    if (reading?.output === undefined) projection.raw.delete(field.slot.id);
    if (!field.template.virtualMembers || !field.parent) continue;
    projection.virtualPaths.add(field.path);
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
   * @returns Reading used when the parent assembles its own value.
   */
  function visit(
    field: Field,
    admitted: boolean,
    inherited?: { value: Value; demand?: MaterializationDemand },
  ): Reading {
    const { id, raw } = field.slot;
    const facets = selected.get(id) ?? {};
    const hasArray = isArrayTemplate(field.template);
    const hasObject =
      field.template.properties.size > 0 ||
      isRecord(field.template.schema.properties);
    const fixed = field.template.prefixItems?.length ?? 0;
    const hasTypeConflict = facets.types?.length === 0;
    const declaredTypes: readonly Kind[] =
      (hasTypeConflict ? field.template.base.types : facets.types) ??
      (hasArray ? ['array'] : hasObject ? ['object'] : allKinds);
    const types: readonly Kind[] =
      facets.nullable && !declaredTypes.includes('null')
        ? [...declaredTypes, 'null']
        : declaredTypes;
    const isLive = admitted && (lives.get(id) ?? false);
    const base = inherited
      ? inherited.value
      : hasArray
        ? keptSource(field.slot)
        : raw;
    projection.base.set(id, base);
    const derived = isLive ? projection.computed.get(id) : undefined;
    const input = derived ? derived.value : base;
    const acceptsObject =
      types.includes('object') &&
      (hasObject ||
        types.every((type) => type === 'object' || type === 'null'));
    const acceptsArray = types.includes('array') && hasArray;
    const fitsObject = input === undefined || isRecord(input);
    const fitsArray = input === undefined || Array.isArray(input);
    const admitsChildren =
      isLive && ((acceptsObject && fitsObject) || (acceptsArray && fitsArray));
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
      input !== undefined &&
      ((acceptsObject && fitsObject) || (acceptsArray && fitsArray))
        ? (formulaDemand ?? admissions.get(id))
        : admissions.get(id);
    if (isLive && demand) projection.shapeDemands.set(id, demand);
    const count = acceptsArray && Array.isArray(input) ? input.length : 0;
    if (isLive && acceptsArray) projection.arraySizes.set(id, count);
    const reading: Reading = {
      instance: field.slot.instance,
      isLive,
      types,
      ...(hasTypeConflict ? { hasTypeConflict } : {}),
      omitEmpty: facets.omitEmpty,
      omitTrailingEmpty: facets.omitTrailingEmpty,
      value: undefined,
      output: undefined,
      keptSource: hasArray ? keptSource(field.slot) : raw,
      handlers: isLive
        ? facets.handlers?.map(({ order }) => order).sort((a, b) => a - b)
        : undefined,
    };
    projection.readings.set(field.path, reading);
    const children = field.children.map((child, index) => {
      const childValue =
        isRecord(input) || Array.isArray(input)
          ? Reflect.get(input, child.name)
          : undefined;
      return visit(
        child,
        admitsChildren && (!acceptsArray || index < Math.max(fixed, count)),
        isDerivedBase
          ? { value: childValue, demand: formulaDemand }
          : undefined,
      );
    });
    if (field.template.virtualMembers) return reading;
    let value =
      input === null && isArrayLeaf(field, types)
        ? undefined
        : readInput(input, types);
    let output = value;
    if (acceptsObject && fitsObject) {
      const extras = isRecord(input)
        ? Object.entries(input).filter(
            ([name]) => !field.template.properties.has(name),
          )
        : [];
      const outputs = [...extras];
      for (const [index, child] of children.entries()) {
        const { name } = field.children[index];
        if (child.output !== undefined) outputs.push([name, child.output]);
      }
      value = output = Object.fromEntries(outputs);
    } else if (acceptsArray && fitsArray) {
      const outputCount = children.reduce(
        (length, child, index) =>
          child.output !== undefined ? Math.max(length, index + 1) : length,
        count,
      );
      value = output = Array.from({ length: outputCount }, (_, index) => {
        const child = children[index];
        if (!child) return Array.isArray(input) ? (input[index] ?? null) : null;
        return child.output === undefined
          ? emptyPosition(child.types)
          : child.output;
      });
    } else if (
      input === undefined &&
      types.includes('array') &&
      types.every((type) => type === 'array' || type === 'null')
    ) {
      value = output = [];
    }
    reading.value = canonicalValue(value);
    reading.output = isLive
      ? canonicalValue(projectOutput(output, facets, !field.parent))
      : undefined;
    if (isLive)
      projection.raw.set(
        id,
        inherited || derived ? input : keptSource(field.slot, true),
      );
    if (isLive && acceptsArray && Array.isArray(output)) {
      const length = Array.isArray(reading.output) ? reading.output.length : 0;
      for (const [index, child] of children.entries()) {
        if (index >= length) suppressOutput(field.children[index]);
        else if (child.output === undefined && Array.isArray(reading.output))
          child.output = reading.output[index];
      }
    }
    if (isLive && reading.output === undefined)
      for (const child of field.children) suppressOutput(child);
    return reading;
  }

  /**
   * Hide a projected subtree removed by a container's output options.
   * @param field - Root of the suppressed subtree.
   */
  function suppressOutput(field: Field): void {
    const reading = projection.readings.get(field.path);
    if (reading) reading.output = undefined;
    projection.raw.delete(field.slot.id);
    for (const child of field.children) suppressOutput(child);
  }
}

/**
 * Supply the empty value of the selected kind for a position that still exists.
 * @param types - Current allowed kinds of the item.
 * @returns Empty container for an unambiguous container type, or null.
 */
function emptyPosition(types: readonly Kind[]): Value {
  const kinds = types.filter((type) => type !== 'null');
  if (kinds.length !== 1) return null;
  if (kinds[0] === 'object') return {};
  if (kinds[0] === 'array') return [];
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
