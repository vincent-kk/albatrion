import { canonicalValue } from './canonicalValue';
import { isArrayTemplate } from './isArrayTemplate';
import { isRecord } from './isRecord';
import { keptSource } from './keptSource';
import { projectOutput } from './projectOutput';
import { readInput } from './readInput';
import type { Facets, Field, Key, Kind, Reading, Value } from './types';

/** Contribution evaluated by a gate, in field-value form. */
export interface Contribution {
  /** Target occurrence ID. */
  instance: number;
  /** Facets supplied when the gate selected this branch. */
  facets: Facets;
  /** Selected liveness, when the declaration sets it. */
  isLive?: boolean;
}

/** A selected formula's current value on one field. */
export interface Computed {
  /** Evaluated declaration and dependency tuple. */
  key: Key;
  /** Formula result or held value. */
  value: Value;
  /** Whether the formula supplies a base for this object's children. */
  isFormula: boolean;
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
  for (const field of fields) {
    selected.set(field.slot.id, { ...field.template.base });
    lives.set(
      field.slot.id,
      field.template.isBase &&
        (!field.template.active || effects.undecidedDirectStartsLive === true),
    );
  }
  const gates = [...effects.gates].sort(([left], [right]) => left - right);
  for (const [, contributions] of gates) {
    for (const { instance, facets, isLive } of contributions) {
      const target = selected.get(instance);
      if (target) {
        const { handlers, ...settings } = facets;
        Object.assign(target, settings);
        if (handlers)
          target.handlers = [...(target.handlers ?? []), ...handlers];
      }
      if (isLive !== undefined) lives.set(instance, isLive);
    }
  }
  const projection: Projection = {
    readings: new Map(),
    selected,
    computed: new Map(),
    base: new Map(),
    raw: new Map(),
    arraySizes: new Map(),
  };
  for (const { instance, result } of effects.computed.values()) {
    if (selected.get(instance)?.derived?.order === result.key.declaration)
      projection.computed.set(instance, result);
  }
  const root = fields[0];
  if (root) visit(root, true);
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
    inherited?: { value: Value },
  ): Reading {
    const { id, raw } = field.slot;
    const facets = selected.get(id) ?? {};
    const hasArray = isArrayTemplate(field.template);
    const fixed = field.template.prefixItems?.length ?? 0;
    const declaredTypes: readonly Kind[] =
      facets.types ??
      (hasArray
        ? ['array']
        : field.template.properties.size > 0
          ? ['object']
          : allKinds);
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
      types.includes('object') && field.template.properties.size > 0;
    const acceptsArray = types.includes('array') && hasArray;
    const fitsObject = input === undefined || isRecord(input);
    const fitsArray = input === undefined || Array.isArray(input);
    const admitsChildren =
      isLive && ((acceptsObject && fitsObject) || (acceptsArray && fitsArray));
    const isDerivedBase =
      derived?.isFormula === true || inherited !== undefined;
    const count = acceptsArray && Array.isArray(input) ? input.length : 0;
    if (isLive && acceptsArray) projection.arraySizes.set(id, count);
    const reading: Reading = {
      instance: field.slot.instance,
      isLive,
      types,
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
        isDerivedBase ? { value: childValue } : undefined,
      );
    });
    let value = readInput(input, types);
    let output = value;
    if (acceptsObject && fitsObject) {
      const extras = isRecord(input)
        ? Object.entries(input).filter(
            ([name]) => !field.template.properties.has(name),
          )
        : [];
      const entries = [...extras];
      const outputs = [...extras];
      for (const [index, child] of children.entries()) {
        const { name } = field.children[index];
        if (child.isLive && child.value !== undefined)
          entries.push([name, child.value]);
        if (child.output !== undefined) outputs.push([name, child.output]);
      }
      if (isRecord(input) || entries.length > 0)
        value = Object.fromEntries(entries);
      else value = undefined;
      output =
        isRecord(input) || outputs.length > 0
          ? Object.fromEntries(outputs)
          : undefined;
    } else if (
      acceptsArray &&
      fitsArray &&
      (Array.isArray(input) || fixed > 0)
    ) {
      const valueCount = children.reduce(
        (length, child, index) =>
          child.isLive && child.value !== undefined
            ? Math.max(length, index + 1)
            : length,
        count,
      );
      const outputCount = children.reduce(
        (length, child, index) =>
          child.output !== undefined ? Math.max(length, index + 1) : length,
        count,
      );
      if (Array.isArray(input) || valueCount > 0)
        value = Array.from({ length: valueCount }, (_, index) =>
          index < children.length
            ? ((children[index].isLive ? children[index].value : undefined) ??
              null)
            : Array.isArray(input)
              ? (input[index] ?? null)
              : null,
        );
      if (Array.isArray(input) || outputCount > 0)
        output = Array.from({ length: outputCount }, (_, index) =>
          index < children.length
            ? (children[index].output ?? null)
            : Array.isArray(input)
              ? (input[index] ?? null)
              : null,
        );
    }
    reading.value = canonicalValue(value);
    reading.output = isLive
      ? canonicalValue(projectOutput(output, facets, !field.parent))
      : undefined;
    if (isLive && (!facets.omitEmpty || reading.output !== undefined))
      projection.raw.set(
        id,
        inherited || derived ? input : keptSource(field.slot, true),
      );
    if (isLive && acceptsArray && Array.isArray(output)) {
      const length = Array.isArray(reading.output) ? reading.output.length : 0;
      for (const [index, child] of children.entries()) {
        if (index >= length) suppressOutput(field.children[index]);
        else if (child.output === undefined) child.output = null;
      }
    }
    if (isLive && facets.omitEmpty && reading.output === undefined)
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
