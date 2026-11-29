import { hasOwnProperty } from '@winglet/common-utils/lib';

import { OutsideReferenceError } from './OutsideReferenceError';
import { append } from './append';
import { bindWatches } from './bindWatches';
import { comparePosition } from './comparePosition';
import { compileCondition } from './compileCondition';
import { compileExpression } from './compileExpression';
import { compileFacets } from './compileSchema/compileFacets';
import type {
  CompiledTemplate,
  SchemaDeclaration,
  ScopedCondition,
} from './compileSchema/compiledTemplate';
import { conjoinConditions } from './compileSchema/conjoinConditions';
import { localReferences } from './compileSchema/localReferences';
import { rebaseRead } from './compileSchema/rebaseRead';
import {
  REPEATED_ITEM,
  type TargetOverlay,
} from './compileSchema/targetOverlay';
import { isRecord } from './isRecord';
import type { Gate, Schema, Value } from './types';

/** Syntax decoded by this front end, including validation-only field keywords. */
const fieldKeywords = [
  'type',
  'default',
  'properties',
  'items',
  'prefixItems',
  'controls',
  'allOf',
  'if',
  'then',
  'else',
  'nullable',
  'options',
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
  '$ref',
  '$defs',
  'definitions',
  '$schema',
  '$id',
  'id',
];

/** Deferred allocation of a numeric identity after rank comparison. */
interface NumberedDeclaration {
  /** Lexicographic order key. */
  rank: number[];
  /** Installs the next stable identity or set of facet identities. */
  assign: () => void;
}

/** Data edge at which one child's declarations are gathered. */
type ChildName = string | typeof REPEATED_ITEM;

/**
 * Compile authored declarations and their condition conjunctions independently.
 * @param schema - Authored schema at the root of the form.
 * @returns Template graph containing structure, declarations and scoped reads.
 */
export function compileSchema(schema: Schema): CompiledTemplate {
  const numbered: NumberedDeclaration[] = [];
  const building = new Map<string, CompiledTemplate>();
  let isRecursive = false;
  let references: ReturnType<typeof localReferences> | undefined;
  const resolveReference = (reference: string, path: string) =>
    (references ??= localReferences(schema))(reference, path);
  let order = 0;
  const next = () => order++;
  const root = build(
    [
      {
        schema,
        schemaPath: '#',
        rank: [],
        conditions: [],
      },
    ],
    0,
  );
  numbered.sort((a, b) => comparePosition(a.rank, b.rank));
  for (const { assign } of numbered) assign();
  if (isRecursive) root.isRecursive = true;
  bindWatches(root);
  return root;

  /**
   * Collect every schema contribution to one occurrence before binding children.
   * @param inputs - Contributions from enclosing object, list or tuple declarations.
   * @param depth - Data depth of the slot being compiled.
   * @param parent - Immediate owner of this field's gate bindings.
   * @param known - Conditions already guaranteed by the admission of an enclosing field.
   * @returns A template reused for occurrences at the same compiled edge.
   */
  function build(
    inputs: SchemaDeclaration[],
    depth: number,
    parent?: CompiledTemplate,
    known: readonly ScopedCondition[] = [],
  ): CompiledTemplate {
    const key = JSON.stringify(inputs.map(({ schemaPath }) => schemaPath));
    const recursive = building.get(key);
    if (recursive) {
      isRecursive = true;
      return recursive;
    }
    const declarations = inputs.flatMap((input) =>
      collect(input, depth, resolveReference),
    );
    const template: CompiledTemplate = {
      schema: inputs[0].schema,
      schemaPath: inputs[0].schemaPath,
      order: -1,
      base: {},
      isBase: false,
      properties: new Map(),
      gates: [],
      declarations,
    };
    building.set(key, template);
    const source = declarations.find((entry) => !entry.controlGroup);
    if (!source) throw new OutsideReferenceError('properties');
    template.schema = source.schema;
    template.schemaPath = source.schemaPath;
    numbered.push({
      rank: source.rank,
      assign: () => {
        template.order = next();
      },
    });
    const runtime = declarations.map((entry) => ({
      ...entry,
      conditions: entry.conditions.filter(
        (condition) => !known.includes(condition),
      ),
    }));
    const base = runtime.find(
      (entry) =>
        !entry.fragment &&
        !entry.controlGroup &&
        entry.conditions.every(
          ({ depth: host, kind }) => host === depth && kind === 'active',
        ),
    );
    template.isBase = base !== undefined;
    if (base) {
      template.schema = base.schema;
      template.schemaPath = base.schemaPath;
    }
    for (const entry of runtime) {
      if (entry === base) {
        numbered.push({
          rank: entry.rank,
          assign: () => {
            template.base = compileFacets(entry.schema, next, entry.schemaPath);
            if (entry.conditions.length)
              template.active = {
                expression: conjoinConditions(entry.conditions, depth),
                order: next(),
              };
          },
        });
      } else bind(entry, template, parent, depth);
    }

    const shapes = declarations.filter(
      ({ fragment, controlGroup }) => !fragment && !controlGroup,
    );
    const common =
      shapes[0]?.conditions.filter((condition) =>
        shapes.every(({ conditions }) => conditions.includes(condition)),
      ) ?? [];
    const childKnown = declarations.some((entry) => entry.reference)
      ? [...known, ...common]
      : known;
    const properties = new Map<ChildName, SchemaDeclaration[]>();
    const tuple = new Map<number, SchemaDeclaration[]>();
    for (const declaration of declarations) {
      if (declaration.controlGroup) continue;
      for (const [index, [key, child]] of Object.entries(
        record(declaration.schema.properties ?? {}, 'properties'),
      ).entries()) {
        const inputs = properties.get(key) ?? [];
        properties.set(key, inputs);
        const group = fragmentControls(declaration, depth);
        if (group) inputs.push(group);
        inputs.push(childInput(declaration, 'properties', index, key, child));
      }
      const { prefixItems, items } = declaration.schema;
      if (prefixItems !== undefined) {
        if (!Array.isArray(prefixItems))
          throw new OutsideReferenceError('prefixItems');
        prefixItems.forEach((child, index) => {
          const inputs = tuple.get(index) ?? [];
          inputs.push(
            childInput(declaration, 'prefixItems', index, String(index), child),
          );
          tuple.set(index, inputs);
        });
      }
      if (items !== undefined && items !== false) {
        const inputs = properties.get(REPEATED_ITEM) ?? [];
        inputs.push({
          schema: record(items, 'items'),
          schemaPath: append(declaration.schemaPath, 'items'),
          rank: [...declaration.rank, 0, 0],
          conditions: declaration.conditions,
        });
        properties.set(REPEATED_ITEM, inputs);
      }
    }
    for (const declaration of declarations)
      bindFields(declaration, properties, depth);
    for (const [key, inputs] of properties) {
      const child = build(inputs, depth + 1, template, childKnown);
      if (key === REPEATED_ITEM) template.items = child;
      else template.properties.set(key, child);
    }
    bindVirtualGroups(template, declarations, depth);
    if (tuple.size) {
      if (template.properties.size)
        throw new OutsideReferenceError('prefixItems');
      template.prefixItems = [...tuple]
        .sort(([a], [b]) => a - b)
        .map(([, inputs]) => build(inputs, depth + 1, template, childKnown));
    }
    building.delete(key);
    return template;
  }

  /**
   * Bind source-less sibling views to the base declaration which authors them.
   * @param template - The object exposing the virtual addresses.
   * @param declarations - The object's authored contributions.
   * @param depth - Depth of the object exposing the views.
   */
  function bindVirtualGroups(
    template: CompiledTemplate,
    declarations: SchemaDeclaration[],
    depth: number,
  ): void {
    for (const declaration of declarations) {
      if (declaration.controlGroup) continue;
      const options = declaration.schema.options;
      if (!isRecord(options) || !hasOwnProperty(options, 'virtual')) continue;
      if (declaration.schema !== template.schema || declaration.fragment)
        throw new OutsideReferenceError('overlay options.virtual');
      for (const [name, input] of Object.entries(record(options.virtual, 'options.virtual'))) {
        const group = record(input, 'options.virtual');
        const { fields, controls = {} } = group;
        if (
          Object.keys(group).some((key) => key !== 'fields' && key !== 'controls') ||
          !Array.isArray(fields) ||
          !fields.every((member) => typeof member === 'string') ||
          fields.some((member) => !template.properties.has(member) || template.properties.get(member)?.virtualMembers) ||
          template.properties.has(name)
        )
          throw new OutsideReferenceError('options.virtual.' + name);
        if (Object.keys(record(controls, 'controls')).some((key) => key !== 'active' && key !== 'injectTo'))
          throw new OutsideReferenceError('options.virtual.' + name + '.controls');
        const schemaPath = append(declaration.schemaPath + '/options/virtual', name);
        const view = build([{
          schema: { controls },
          schemaPath,
          rank: [...declaration.rank, 0, template.properties.size],
          conditions: [],
        }], depth + 1, template, name);
        view.schema = group;
        view.virtualMembers = fields;
        template.properties.set(name, view);
      }
    }
  }

  /**
   * Materialize one contribution as a guard over its target rather than its subtree.
   * @param entry - Authored schema or addressed controls.
   * @param target - Slot receiving the contribution.
   * @param parent - Template exposing the target's possible type and output flags.
   * @param depth - Target depth, used to rebase condition reads.
   */
  function bind(
    entry: SchemaDeclaration,
    target: CompiledTemplate,
    parent: CompiledTemplate | undefined,
    depth: number,
  ): void {
    numbered.push({
      rank: entry.rank,
      assign: () => {
        const { schema, fragment, conditions } = entry;
        const facets = compileFacets(
          fragment ? { ...schema, controls: {} } : schema,
          next,
          entry.schemaPath,
        );
        if (entry.controlGroup && facets.derived) {
          const { expression } = facets.derived;
          facets.derived.expression = {
            ...expression,
            paths: expression.paths.map((path) => rebaseRead(path, 1)),
          };
        }
        if (
          Object.keys(facets).length === 0 &&
          (target.isBase || entry.controlGroup || fragment)
        )
          return;
        const patch: TargetOverlay = {
          target,
          ownerClimb: depth - (conditions[0]?.depth ?? depth),
          admitsField:
            !entry.controlGroup && !entry.fragment && !entry.reference,
          facets: entry.controlGroup ? facets : { ...facets, schema },
        };
        const gate: Gate = {
          order: next(),
          condition: conjoinConditions(conditions, depth),
          branches: [[patch], []],
        };
        target.gates.push(gate);
        if (
          parent &&
          parent !== target &&
          (facets.types || facets.omitTrailingEmpty !== undefined)
        )
          parent.gates.push(gate);
      },
    });
  }
}

/**
 * Expand the fragments authoring contributions at this same field.
 * @param input - One field or fragment.
 * @param depth - Data depth at which its conditions read the host.
 * @param resolve - Access to reference targets in the original document.
 * @param visiting - Authored schemas expanded at this same slot.
 * @returns Contributions in collection preorder, before vector comparison.
 */
function collect(
  input: SchemaDeclaration,
  depth: number,
  resolve: ReturnType<typeof localReferences>,
  visiting: readonly string[] = [],
): SchemaDeclaration[] {
  const { schema, schemaPath, rank } = input;
  if (visiting.includes(schemaPath)) return [];
  for (const key of Object.keys(schema))
    if (!fieldKeywords.includes(key)) throw new OutsideReferenceError(key);
  const references: SchemaDeclaration[] = [];
  for (let source = input; hasOwnProperty(source.schema, '$ref'); ) {
    if (typeof source.schema.$ref !== 'string')
      throw new OutsideReferenceError('$ref');
    const next = resolve(source.schema.$ref, source.schemaPath);
    if (
      next.schemaPath === schemaPath ||
      visiting.includes(next.schemaPath) ||
      references.some((item) => item.schemaPath === next.schemaPath)
    )
      break;
    source = { ...source, ...next };
    references.push(source);
  }
  const conditions = [...input.conditions];
  if (!input.controlGroup)
    for (const source of [input, ...references]) {
      const controls = record(source.schema.controls ?? {}, 'controls');
      const path = append(append(source.schemaPath, 'controls'), 'active');
      if (
        hasOwnProperty(controls, 'active') &&
        !conditions.some(
          (condition) =>
            condition.depth === depth && condition.schemaPath === path,
        )
      )
        conditions.push({
          kind: 'active',
          schemaPath: path,
          depth,
          expression: compileExpression(controls.active, 'active'),
        });
    }
  const current = { ...input, conditions };
  const stack = [...visiting, schemaPath];
  const result: SchemaDeclaration[] = [current];
  if (references[0])
    result.push(
      ...collect(
        {
          ...current,
          schema: references[0].schema,
          schemaPath: references[0].schemaPath,
          reference: true,
        },
        depth,
        resolve,
        stack,
      ),
    );
  if (schema.allOf !== undefined) {
    if (!Array.isArray(schema.allOf)) throw new OutsideReferenceError('allOf');
    schema.allOf.forEach((fragment, index) => {
      if (fragment === false) return;
      result.push(
        ...collect(
          {
            schema: record(fragment, 'allOf'),
            schemaPath: append(append(schemaPath, 'allOf'), String(index)),
            rank: [...rank, 1, index],
            conditions: current.conditions,
            fragment: true,
          },
          depth,
          resolve,
          stack,
        ),
      );
    });
  }
  if (hasOwnProperty(schema, 'if')) {
    const expression = compileCondition(schema.if);
    for (const [index, keyword] of ['then', 'else'].entries()) {
      const branch = schema[keyword];
      if (branch === undefined || branch === false) continue;
      result.push(
        ...collect(
          {
            schema: record(branch, keyword),
            schemaPath: append(schemaPath, keyword),
            rank: [...rank, 2, index],
            conditions: [
              ...current.conditions,
              {
                kind: 'if',
                schemaPath: append(schemaPath, 'if'),
                depth,
                expression,
                isNegated: index === 1,
              },
            ],
            fragment: true,
          },
          depth,
          resolve,
          stack,
        ),
      );
    }
  }
  return result;
}

/**
 * Collect controls of a fragment for each declared direct child.
 * @param declaration - Fragment owning the corresponding property declaration.
 * @param depth - Data depth of the owning fragment.
 * @returns Child-addressed controls when specified.
 */
function fragmentControls(
  declaration: SchemaDeclaration,
  depth: number,
): SchemaDeclaration | undefined {
  if (!declaration.fragment) return;
  const controls = record(declaration.schema.controls ?? {}, 'controls');
  const { active, ...settings } = controls;
  if (!Object.keys(settings).length) return;
  validateChildControls(settings);
  return controlGroup(
    declaration,
    settings,
    append(declaration.schemaPath, 'controls'),
    depth,
  );
}

/**
 * Bind fields entries to matching children and carry any scoped admissions.
 * @param declaration - Owner of the field groups.
 * @param properties - Child contributions, including fragment-introduced fields.
 * @param depth - Depth of the owning object.
 */
function bindFields(
  declaration: SchemaDeclaration,
  properties: Map<ChildName, SchemaDeclaration[]>,
  depth: number,
): void {
  const controls = record(declaration.schema.controls ?? {}, 'controls');
  if (controls.fields === undefined) return;
  if (declaration.fragment || !Array.isArray(controls.fields))
    throw new OutsideReferenceError('fields');
  for (const [index, item] of controls.fields.entries()) {
    const entry = record(item, 'fields');
    const path = append(
      append(
        append(append(declaration.schemaPath, 'controls'), 'fields'),
        String(index),
      ),
      'controls',
    );
    const values = record(entry.controls ?? {}, 'controls');
    validateChildControls(values);
    if (!Array.isArray(entry.targets))
      throw new OutsideReferenceError('targets');
    for (const name of entry.targets) {
      if (typeof name !== 'string') throw new OutsideReferenceError('targets');
      const inputs = properties.get(name);
      if (!inputs) throw new OutsideReferenceError('targets');
      if (hasOwnProperty(values, 'active'))
        for (const child of inputs) {
          if (child.controlGroup) continue;
          child.conditions = [
            ...child.conditions,
            {
              kind: 'active',
              schemaPath: append(path, 'active'),
              depth,
              expression: compileExpression(values.active, 'active'),
              appliesWhen: declaration.conditions,
            },
          ];
        }
      inputs.push(controlGroup(declaration, values, path, depth));
    }
  }
}

/**
 * Compile child-directed settings in the owning object's expression scope.
 * @param owner - Slot contribution that owns the controls.
 * @param controls - Child controls already checked for legal names.
 * @param schemaPath - Original controls location.
 * @param depth - Original expression host depth.
 * @returns A synthetic contribution ordered at its actual authored owner.
 */
function controlGroup(
  owner: SchemaDeclaration,
  controls: Schema,
  schemaPath: string,
  depth: number,
): SchemaDeclaration {
  const gates = hasOwnProperty(controls, 'active')
    ? [
        ...owner.conditions,
        {
          kind: 'active' as const,
          schemaPath: append(schemaPath, 'active'),
          depth,
          expression: compileExpression(controls.active, 'active'),
        },
      ]
    : owner.conditions;
  return {
    schema: { controls },
    schemaPath,
    rank: owner.rank,
    conditions: gates,
    controlGroup: true,
  };
}

/**
 * Decode a structural child and preserve the guards carried by its author.
 * @param owner - Enclosing contribution.
 * @param keyword - Properties or positional schema keyword.
 * @param index - Declaration rank within the owning keyword.
 * @param key - Authored property or tuple name.
 * @param child - Authored child schema.
 * @returns Contribution at the child slot.
 */
function childInput(
  owner: SchemaDeclaration,
  keyword: string,
  index: number,
  key: string,
  child: Value,
): SchemaDeclaration {
  return {
    schema: record(child, keyword),
    schemaPath: append(append(owner.schemaPath, keyword), key),
    rank: [...owner.rank, 0, index],
    conditions: owner.conditions,
  };
}

/**
 * Reject controls outside the directly addressed child vocabulary.
 * @param controls - Values written in a fragment or fields clause.
 */
function validateChildControls(controls: Schema): void {
  for (const name of Object.keys(controls))
    if (
      ![
        'active',
        'default',
        'derived',
        'inactiveValue',
        'unsetOnInactive',
      ].includes(name)
    )
      throw new OutsideReferenceError(name);
}

/**
 * Validate a schema container before inspecting it.
 * @param value - Authored input.
 * @param keyword - Position reported when input is malformed.
 * @returns Inspectable object or the unrestricted true schema.
 */
function record(value: Value, keyword: string): Schema {
  if (value === true) return {};
  if (!isRecord(value)) throw new OutsideReferenceError(keyword);
  return value;
}
