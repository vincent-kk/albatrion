import { hasOwnProperty } from '@winglet/common-utils/lib';

import { OutsideReferenceError } from './OutsideReferenceError';
import { compileCondition } from './compileCondition';
import { compileExpression } from './compileExpression';
import { compileOptions } from './compileOptions';
import { isRecord } from './isRecord';
import type {
  Expression,
  Facets,
  Gate,
  Kind,
  Overlay,
  Schema,
  Template,
  Value,
} from './types';

/** Required keys of a node, separate from the gate predicate vocabulary. */
const fieldKeywords = [
  'type',
  'default',
  'properties',
  'items',
  'prefixItems',
  'controls',
  'allOf',
  'nullable',
  'options',
];

/** Literal validation vocabulary ignored on fields but never inside a gate predicate. */
const validationKeywords = [
  'required',
  'const',
  'enum',
  'minLength',
  'maxLength',
  'pattern',
  'format',
  'minimum',
  'maximum',
  'exclusiveMinimum',
  'exclusiveMaximum',
  'multipleOf',
  'minItems',
  'maxItems',
  'uniqueItems',
  'minProperties',
  'maxProperties',
  'dependentRequired',
];

/**
 * Check the supported schema vocabulary and assign declaration identities.
 * @param schema - Authored schema at the root of the form.
 * @returns A template tree without any operation state or engine nodes.
 */
export function compileSchema(schema: Schema): Template {
  let order = 0;

  /**
   * Bind object keys before walking declarations, including forward gate targets.
   * @param input - One field schema in the properties or items tree.
   * @param isBase - Whether the field exists outside a host gate.
   * @returns Template whose authored controls have yet to be compiled.
   */
  function structure(input: Value, isBase: boolean): Template {
    const schema = requireRecord(input, 'schema');
    const template: Template = {
      order: -1,
      isBase,
      base: {},
      properties: new Map(),
      gates: [],
    };
    if (hasOwnProperty(schema, 'properties'))
      for (const [name, child] of Object.entries(
        requireRecord(schema.properties, 'properties'),
      ))
        template.properties.set(name, structure(child, true));
    if (hasOwnProperty(schema, 'prefixItems')) {
      if (!Array.isArray(schema.prefixItems) || template.properties.size > 0)
        throw new OutsideReferenceError('prefixItems');
      template.prefixItems = schema.prefixItems.map((item) =>
        structure(item, true),
      );
    }
    if (
      hasOwnProperty(schema, 'items') &&
      !(template.prefixItems && schema.items === false)
    )
      template.items = structure(schema.items, true);
    return template;
  }

  /**
   * Compile declarations in text order, independent of the order of target binding.
   * @param input - One field schema in the properties or items tree.
   * @param template - Prepared field and its child slots.
   * @returns Fully compiled field template.
   */
  function field(input: Value, template: Template): Template {
    const schema = requireRecord(input, 'schema');
    template.order = order++;
    for (const [key, value] of Object.entries(schema)) {
      if (validationKeywords.includes(key)) continue;
      if (!fieldKeywords.includes(key)) throw new OutsideReferenceError(key);
      if (key === 'properties') {
        const properties = requireRecord(value, key);
        for (const [name, child] of template.properties)
          if (child.isBase) field(properties[name], child);
      }
      if (key === 'items' && template.items) field(value, template.items);
      if (key === 'prefixItems' && Array.isArray(value))
        template.prefixItems?.forEach((item, index) =>
          field(value[index], item),
        );
      if (key === 'controls') {
        const controls = requireRecord(value, key);
        for (const [name, setting] of Object.entries(controls)) {
          if (name === 'active') {
            const expression = compileExpression(setting, name);
            template.active = { expression, order: order++ };
          } else
            Object.assign(
              template.base,
              facets({ controls: { [name]: setting } }, () => order++),
            );
        }
      }
      if (key === 'type') template.base.types = types(value);
      if (key === 'default') {
        template.base.defaultValue = value;
        template.base.defaultOrder = order++;
      }
      if (key === 'nullable' || key === 'options')
        Object.assign(
          template.base,
          facets({ [key]: value }, () => order++),
        );
      if (key === 'allOf') {
        if (!Array.isArray(value)) throw new OutsideReferenceError(key);
        for (const entry of value) template.gates.push(gate(template, entry));
      }
    }
    return template;
  }

  /**
   * Bind one host selector to the fields that receive its overlays.
   * @param host - Field carrying the allOf.
   * @param input - The gated schema entry.
   * @returns Selector with the true and false contribution lists.
   */
  function gate(host: Template, input: Value): Gate {
    const entry = requireRecord(input, 'allOf');
    const gateOrder = order++;
    if (hasOwnProperty(entry, 'if')) {
      allow(entry, ['if', 'then', 'else']);
      return {
        order: gateOrder,
        condition: compileCondition(entry.if),
        branches: [
          overlays(host, entry.then ?? {}),
          overlays(host, entry.else ?? {}),
        ],
      };
    }
    allow(entry, ['controls', 'properties']);
    const controls = requireRecord(entry.controls, 'controls');
    allow(controls, ['active']);
    const condition = active(controls);
    if (!condition) throw new OutsideReferenceError('allOf');
    return {
      order: gateOrder,
      condition,
      branches: [overlays(host, { properties: entry.properties ?? {} }), []],
    };
  }

  /**
   * Bind each property patch to a template, admitting gate-only fields as needed.
   * @param host - Template whose property keys the branch addresses.
   * @param input - The branch schema containing the property patches.
   * @returns Facets and target predicates in authored order.
   */
  function overlays(host: Template, input: Value): Overlay[] {
    const branch = requireRecord(input, 'then');
    allow(branch, ['properties']);
    return Object.entries(
      requireRecord(branch.properties ?? {}, 'properties'),
    ).map(([name, value]) => {
      const patch = requireRecord(value, 'properties');
      allow(patch, [
        'type',
        'default',
        'controls',
        'nullable',
        'options',
        ...validationKeywords,
      ]);
      let target = host.properties.get(name);
      if (!target) {
        target = field({}, structure({}, false));
        host.properties.set(name, target);
      }
      return {
        target,
        facets: facets(patch, () => order++),
        active: active(requireRecord(patch.controls ?? {}, 'controls')),
      };
    });
  }

  return field(schema, structure(schema, true));
}

/**
 * Decode controls and selectable field metadata.
 * @param schema - A field's settings, excluding structure.
 * @param next - Sequence allocator for rule identities.
 * @returns Changing facets in authored order.
 */
function facets(schema: Schema, next: () => number): Facets {
  const result: Facets = {};
  if (hasOwnProperty(schema, 'type')) result.types = types(schema.type);
  if (hasOwnProperty(schema, 'default')) {
    result.defaultValue = schema.default;
    result.defaultOrder = next();
  }
  if (hasOwnProperty(schema, 'nullable')) {
    if (typeof schema.nullable !== 'boolean')
      throw new OutsideReferenceError('nullable');
    result.nullable = schema.nullable;
  }
  if (hasOwnProperty(schema, 'options'))
    Object.assign(result, compileOptions(schema.options));
  const controls = requireRecord(schema.controls ?? {}, 'controls');
  for (const [key, value] of Object.entries(controls)) {
    switch (key) {
      case 'active':
        break;
      case 'derived':
        result.derived = {
          order: next(),
          expression: compileExpression(value, key),
        };
        break;
      case 'injectTo': {
        const handlerOrder = next();
        const expression =
          typeof value === 'function'
            ? undefined
            : compileExpression(value, key);
        if (expression && expression.paths.length > 0)
          throw new OutsideReferenceError(key);
        const run = expression ? expression.run([]) : value;
        if (typeof run !== 'function') throw new OutsideReferenceError(key);
        if (run.length > 2) throw new OutsideReferenceError('injectTo context');
        result.handlers = [
          { order: handlerOrder, run: (input, context) => run(input, context) },
        ];
        break;
      }
      case 'inactiveValue':
        result.inactiveValue = value;
        break;
      case 'unsetOnInactive':
        if (typeof value !== 'boolean') throw new OutsideReferenceError(key);
        result.unsetOnInactive = value;
        break;
      default:
        throw new OutsideReferenceError(key);
    }
  }
  return result;
}

/**
 * Decode a base or overlay predicate when authored.
 * @param controls - Controls on the target field.
 * @returns Admission condition or undefined for no contribution.
 */
function active(controls: Schema): Expression | undefined {
  return hasOwnProperty(controls, 'active')
    ? compileExpression(controls.active, 'active')
    : undefined;
}

/**
 * Validate a kind list without normalizing its document order.
 * @param value - Authored type or nonempty type array.
 * @returns Kind list accepted by the reference.
 */
function types(value: Value): Kind[] {
  const kinds: unknown[] = Array.isArray(value) ? value : [value];
  return kinds.map((kind) => {
    switch (kind) {
      case 'string':
      case 'number':
      case 'integer':
      case 'boolean':
      case 'object':
      case 'array':
      case 'null':
        return kind;
      default:
        throw new OutsideReferenceError('type');
    }
  });
}

/**
 * Validate that a schema container is an object.
 * @param value - Input candidate.
 * @param keyword - Vocabulary entry owning that container.
 * @returns Inspectable own keys.
 */
function requireRecord(value: Value, keyword: string): Schema {
  if (!isRecord(value)) throw new OutsideReferenceError(keyword);
  return value;
}

/**
 * Reject every key outside a particular grammar position.
 * @param input - Container just decoded.
 * @param keywords - Accepted keys at that position.
 */
function allow(input: Schema, keywords: string[]): void {
  for (const key of Object.keys(input))
    if (!keywords.includes(key)) throw new OutsideReferenceError(key);
}
