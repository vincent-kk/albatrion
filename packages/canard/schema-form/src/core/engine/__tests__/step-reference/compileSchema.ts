import { hasOwnProperty } from '@winglet/common-utils/lib';

import { OutsideReferenceError } from './OutsideReferenceError';
import { append } from './append';
import { bindWatches } from './bindWatches';
import { comparePosition } from './comparePosition';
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
  const declarations: { rank: number[]; assign: () => void }[] = [];
  let order = 0;

  /**
   * Bind object keys before walking declarations, including forward gate targets.
   * @param input - One field schema in the properties or items tree.
   * @param isBase - Whether the field exists outside a host gate.
   * @param schemaPath - Authored pointer fragment for this occurrence.
   * @returns Template whose authored controls have yet to be compiled.
   */
  function structure(
    input: Value,
    isBase: boolean,
    schemaPath: string,
  ): Template {
    const schema = requireRecord(input, 'schema');
    const template: Template = {
      schema,
      schemaPath,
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
        template.properties.set(
          name,
          structure(child, true, append(schemaPath + '/properties', name)),
        );
    const options = schema.options;
    if (isRecord(options) && hasOwnProperty(options, 'virtual')) {
      const groups = requireRecord(options.virtual, 'options.virtual');
      for (const [name, input] of Object.entries(groups)) {
        const group = requireRecord(input, 'options.virtual.' + name);
        allow(group, ['fields', 'controls']);
        const members = group.fields;
        if (
          !Array.isArray(members) ||
          new Set(members).size !== members.length ||
          !Array.from(members).every((member) => typeof member === 'string') ||
          template.properties.has(name)
        )
          throw new OutsideReferenceError(
            'options.virtual.' + name + '.fields',
          );
        const view = structure(
          {},
          true,
          append(schemaPath + '/options/virtual', name),
        );
        view.schema = group;
        view.virtualMembers = members;
        template.properties.set(name, view);
      }
    }
    if (hasOwnProperty(schema, 'prefixItems')) {
      if (!Array.isArray(schema.prefixItems) || template.properties.size > 0)
        throw new OutsideReferenceError('prefixItems');
      template.prefixItems = schema.prefixItems.map((item, index) =>
        structure(item, true, schemaPath + '/prefixItems/' + index),
      );
    }
    if (
      hasOwnProperty(schema, 'items') &&
      !(template.prefixItems && schema.items === false)
    )
      template.items = structure(schema.items, true, schemaPath + '/items');
    return template;
  }

  /**
   * Collect field declarations and their keyword/index rank before numbering.
   * @param input - One field schema in the properties or items tree.
   * @param template - Prepared field and its child slots.
   * @param rank - Authored declaration path as keyword ranks and child indices.
   * @returns Fully compiled field template.
   */
  function field(input: Value, template: Template, rank: number[]): Template {
    const schema = requireRecord(input, 'schema');
    declarations.push({
      rank,
      assign: () => {
        template.order = order++;
      },
    });
    for (const [key, value] of Object.entries(schema)) {
      if (validationKeywords.includes(key)) continue;
      if (!fieldKeywords.includes(key)) throw new OutsideReferenceError(key);
      if (key === 'properties') {
        const properties = requireRecord(value, key);
        Object.entries(properties).forEach(([name, child], index) => {
          const target = template.properties.get(name);
          if (target && !target.virtualMembers) field(child, target, [...rank, 0, index]);
        });
      }
      if (key === 'items' && template.items)
        field(value, template.items, [...rank, 0, 0]);
      if (key === 'prefixItems' && Array.isArray(value))
        template.prefixItems?.forEach((item, index) =>
          field(value[index], item, [...rank, 0, index]),
        );
      if (key === 'controls') {
        const controls = requireRecord(value, key);
        if (hasOwnProperty(controls, 'fields'))
          bindFields(template, controls.fields, rank);
        declarations.push({
          rank,
          assign: () => {
            const expression = active(controls, template.schemaPath);
            if (expression) template.active = { expression, order: order++ };
            Object.assign(
              template.base,
              facets({ controls }, () => order++, template.schemaPath),
            );
          },
        });
      }
      if (key === 'type') template.base.types = types(value);
      if (
        key === 'default' &&
        !hasOwnProperty(
          requireRecord(schema.controls ?? {}, 'controls'),
          'default',
        )
      )
        declarations.push({
          rank,
          assign: () => {
            template.base.defaultValue = value;
            template.base.defaultOrder = order++;
          },
        });
      if (key === 'nullable' || key === 'options')
        Object.assign(
          template.base,
          facets({ [key]: value }, () => order++, template.schemaPath),
        );
      if (key === 'options')
        for (const child of template.properties.values())
          if (child.virtualMembers) {
            const controls = child.schema.controls ?? {};
            allow(requireRecord(controls, 'options.virtual.controls'), [
              'active',
              'injectTo',
            ]);
            field({ controls }, child, [...rank, 0, template.properties.size]);
          }
      if (key === 'allOf') {
        if (!Array.isArray(value)) throw new OutsideReferenceError(key);
        value.forEach((entry, index) =>
          template.gates.push(gate(template, entry, [...rank, 1, index], template.schemaPath + '/allOf/' + index)),
        );
      }
    }
    for (const [name, group] of template.properties)
      if (
        group.virtualMembers?.some((member) => {
          const target = template.properties.get(member);
          return !target || target.virtualMembers !== undefined;
        })
      )
        throw new OutsideReferenceError('options.virtual.' + name + '.fields');
    return template;
  }

  /**
   * Bind one host selector to the fields that receive its overlays.
   * @param host - Field carrying the allOf.
   * @param input - The gated schema entry.
   * @param rank - Authored rank of the allOf entry.
   * @param schemaPath - Authored pointer fragment for the gate.
   * @returns Selector with the true and false contribution lists.
   */
  function gate(host: Template, input: Value, rank: number[], schemaPath: string): Gate {
    const entry = requireRecord(input, 'allOf');
    const condition = hasOwnProperty(entry, 'if')
      ? { ...compileCondition(entry.if), schemaPath: schemaPath + '/if' }
      : active(requireRecord(entry.controls ?? {}, 'controls'), schemaPath);
    if (!condition) throw new OutsideReferenceError('allOf');
    const result: Gate = { order: -1, condition, branches: [[], []] };
    declarations.push({
      rank,
      assign: () => {
        result.order = order++;
      },
    });
    if (hasOwnProperty(entry, 'if')) {
      allow(entry, ['if', 'then', 'else']);
      result.branches = [
        overlays(host, entry.then ?? {}, [...rank, 2, 0], schemaPath + '/then'),
        overlays(host, entry.else ?? {}, [...rank, 2, 1], schemaPath + '/else'),
      ];
    } else {
      allow(entry, ['controls', 'properties']);
      const controls = requireRecord(entry.controls, 'controls');
      allow(controls, ['active', 'default']);
      const children = overlays(
        host,
        { properties: entry.properties ?? {} },
        rank,
        schemaPath,
      );
      result.branches = [
        [
          ...children.flatMap(({ target }) =>
            hasOwnProperty(controls, 'default')
              ? [contribute(target, { controls }, rank, schemaPath, false)]
              : [],
          ),
          ...children,
        ],
        [],
      ];
    }
    return result;
  }

  /**
   * Bind a parent's control groups in their collection order at its rank.
   * @param host - The object authoring the groups.
   * @param input - Authored controls.fields entries.
   * @param rank - Rank of the parent declaration.
   */
  function bindFields(host: Template, input: Value, rank: number[]): void {
    if (!Array.isArray(input)) throw new OutsideReferenceError('fields');
    for (const item of input) {
      const entry = requireRecord(item, 'fields');
      allow(entry, ['targets', 'controls']);
      const controls = requireRecord(entry.controls ?? {}, 'controls');
      allow(controls, ['default']);
      if (!Array.isArray(entry.targets))
        throw new OutsideReferenceError('targets');
      const targets = entry.targets.map((name) => {
        if (typeof name !== 'string')
          throw new OutsideReferenceError('targets');
        const child = host.properties.get(name);
        if (!child) throw new OutsideReferenceError('targets');
        return contribute(child, { controls }, rank, host.schemaPath, false);
      });
      const group: Gate = {
        order: -1,
        condition: { paths: [], run: () => true },
        branches: [targets, []],
      };
      declarations.push({
        rank,
        assign: () => {
          group.order = order++;
        },
      });
      host.gates.push(group);
    }
  }

  /**
   * Schedule one set of settings for numbering at its authored rank.
   * @param target - Addressed template.
   * @param input - Contribution supplied by an authored declaration.
   * @param rank - Keyword and index vector of its author.
   * @param schemaPath - Authored pointer fragment.
   * @param includeSchema - Whether these facets contribute authored metadata.
   * @returns An overlay populated when the ordered declarations are assigned.
   */
  function contribute(
    target: Template,
    input: Schema,
    rank: number[],
    schemaPath: string,
    includeSchema: boolean,
  ): Overlay {
    const overlay: Overlay = { target, facets: {} };
    declarations.push({
      rank,
      assign: () => {
        overlay.facets = facets(input, () => order++, schemaPath);
        if (includeSchema) overlay.facets.schema = input;
      },
    });
    return overlay;
  }

  /**
   * Bind each property patch to a template, admitting gate-only fields as needed.
   * @param host - Template whose property keys the branch addresses.
   * @param input - The branch schema containing the property patches.
   * @param rank - Rank shared by the branch's own settings.
   * @param schemaPath - Authored pointer fragment for the branch.
   * @returns Facets and target predicates in authored order.
   */
  function overlays(host: Template, input: Value, rank: number[], schemaPath: string): Overlay[] {
    const branch = requireRecord(input, 'then');
    allow(branch, ['properties']);
    return Object.entries(
      requireRecord(branch.properties ?? {}, 'properties'),
    ).map(([name, value], index) => {
      const patch = requireRecord(value, 'properties');
      if (isRecord(patch.options) && hasOwnProperty(patch.options, 'virtual'))
        throw new OutsideReferenceError('overlay options.virtual');
      allow(patch, [
        'type',
        'default',
        'controls',
        'nullable',
        'options',
        ...validationKeywords,
      ]);
      let target = host.properties.get(name);
      const patchPath = append(schemaPath + '/properties', name);
      if (!target) {
        target = field({}, structure({}, false, patchPath), [...rank, 0, index]);
        host.properties.set(name, target);
      }
      const result = contribute(target, patch, [...rank, 0, index], patchPath, true);
      result.active = active(requireRecord(patch.controls ?? {}, 'controls'), patchPath);
      return result;
    });
  }

  const root = field(schema, structure(schema, true, '#'), []);
  declarations.sort((a, b) => comparePosition(a.rank, b.rank));
  for (const { assign } of declarations) assign();
  bindWatches(root);
  return root;
}

/**
 * Decode controls and selectable field metadata.
 * @param schema - A field's settings, excluding structure.
 * @param next - Sequence allocator for rule identities.
 * @param schemaPath - Authored pointer fragment for these settings.
 * @returns Changing facets in authored order.
 */
function facets(
  schema: Schema,
  next: () => number,
  schemaPath: string,
): Facets {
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
      case 'fields':
        break;
      case 'default':
        result.defaultValue = value;
        result.defaultOrder = next();
        break;
      case 'watch':
        if (typeof value === 'string') break;
        if (
          !Array.isArray(value) ||
          !value.every((path) => typeof path === 'string')
        )
          throw new OutsideReferenceError(key);
        result.watch = value;
        break;
      case 'derived':
        result.derived = {
          order: next(),
          expression: {
            ...compileExpression(value, key),
            schemaPath: schemaPath + '/controls/derived',
          },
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
          {
            order: handlerOrder,
            schemaPath: schemaPath + '/controls/injectTo',
            run: (input, context) => run(input, context),
          },
        ];
        break;
      }
      case 'inactiveValue':
        result.inactiveValue = value;
        result.inactiveValuePath = schemaPath + '/controls/inactiveValue';
        break;
      case 'resetInteraction':
        result.interactionRules = [
          {
            order: next(),
            expression: {
              ...(typeof value === 'boolean'
                ? { paths: [], run: () => value }
                : compileExpression(value, key)),
              schemaPath: schemaPath + '/controls/resetInteraction',
            },
          },
        ];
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
 * @param schemaPath - Authored pointer fragment for the controlled field.
 * @returns Admission condition or undefined for no contribution.
 */
function active(controls: Schema, schemaPath: string): Expression | undefined {
  return hasOwnProperty(controls, 'active')
    ? {
        ...compileExpression(controls.active, 'active'),
        schemaPath: schemaPath + '/controls/active',
      }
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
