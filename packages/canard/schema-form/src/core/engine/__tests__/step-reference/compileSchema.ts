import { hasOwnProperty } from '@winglet/common-utils/lib';

import { OutsideReferenceError } from './OutsideReferenceError';
import { append } from './append';
import { comparePosition } from './comparePosition';
import { type ConditionProvider, compileCondition } from './compileCondition';
import { bindFields } from './compileSchema/bindFields';
import { bindVirtualMembers } from './compileSchema/bindVirtualMembers';
import { bindWatches } from './compileSchema/bindWatches';
import { branchTypeHint } from './compileSchema/branchTypeHint';
import { collectSchemaDeclarations } from './compileSchema/collectSchemaDeclarations';
import { compileFacets } from './compileSchema/compileFacets';
import { compileTerminal } from './compileSchema/compileTerminal';
import type {
  CompiledTemplate,
  SchemaDeclaration,
  ScopedCondition,
} from './compileSchema/compiledTemplate';
import { conjoinConditions } from './compileSchema/conjoinConditions';
import { fragmentControls } from './compileSchema/fragmentControls';
import { itemFoldKey } from './compileSchema/itemFoldKey';
import { localReferences } from './compileSchema/localReferences';
import { readVirtualGroups } from './compileSchema/readVirtualGroups';
import { rebaseRead } from './compileSchema/rebaseRead';
import { schemaRecord } from './compileSchema/schemaRecord';
import {
  REPEATED_ITEM,
  type TargetOverlay,
} from './compileSchema/targetOverlay';
import type { Gate, Schema, Value } from './types';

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
 * @param conditionProvider - Pure predicate compiler for JSON Schema conditions.
 * @returns Template graph containing structure, declarations and scoped reads.
 */
export function compileSchema(
  schema: Schema,
  conditionProvider: ConditionProvider = compileCondition,
): CompiledTemplate {
  const numbered: NumberedDeclaration[] = [];
  const building = new Map<string, CompiledTemplate>();
  let isRecursive = false;
  let hasItemFolds = false;
  let hasTerminals = false;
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
  if (hasItemFolds) root.hasItemFolds = true;
  if (hasTerminals) root.hasTerminals = true;
  bindWatches(root);
  return root;

  /**
   * Collect every schema contribution to one occurrence before binding children.
   * @param inputs - Contributions from enclosing object, list or tuple declarations.
   * @param depth - Data depth of the slot being compiled.
   * @param parent - Immediate owner of this field's gate bindings.
   * @param known - Conditions already guaranteed by the admission of an enclosing field.
   * @param isItem - This is a repeated or fixed positional item place.
   * @returns A template reused for occurrences at the same compiled edge.
   */
  function build(
    inputs: SchemaDeclaration[],
    depth: number,
    parent?: CompiledTemplate,
    known: readonly ScopedCondition[] = [],
    isItem = false,
  ): CompiledTemplate {
    const key = JSON.stringify(inputs.map(({ schemaPath }) => schemaPath));
    const recursive = building.get(key);
    if (recursive) {
      isRecursive = true;
      return recursive;
    }
    const declarations = inputs.flatMap((input) =>
      collectSchemaDeclarations(
        input,
        depth,
        resolveReference,
        conditionProvider,
      ),
    );
    const template: CompiledTemplate = {
      schema: inputs[0].schema,
      schemaPath: inputs[0].schemaPath,
      order: -1,
      base: {},
      isBase: false,
      isTerminal: compileTerminal(declarations),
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
    const shapes = declarations.filter(
      ({ fragment, controlGroup, reference }) =>
        !fragment && !controlGroup && !reference,
    );
    if (isItem) {
      const kinds = [...shapes]
        .sort((left, right) => comparePosition(left.rank, right.rank))
        .map(({ schema }) => {
          const hint = branchTypeHint(schema);
          const types = compileFacets(
            hint,
            next,
            append(source.schemaPath, 'controls'),
          ).types;
          if (types) return itemFoldKey(types);
          if (schema.properties !== undefined) return 'object';
          if (schema.items !== undefined || schema.prefixItems !== undefined)
            return 'array';
          return undefined;
        });
      const first = kinds[0];
      template.inactiveItemKind =
        first === 'object' || first === 'array' ? first : 'leaf';
      const folds = [...new Set(kinds.filter((kind) => kind !== undefined))];
      if (
        folds.length > 1 &&
        shapes.every(({ conditions }) => conditions.length > 0)
      ) {
        template.itemFolds = folds;
        hasItemFolds = true;
      }
    }
    const runtime = declarations.map((entry) => ({
      ...entry,
      schema: entry.declarationOnly
        ? !entry.fragment && shapes.length === 1
          ? { ...branchTypeHint(entry.schema), ...entry.schema }
          : shapes.every(({ declarationOnly }) => declarationOnly) &&
              !entry.fragment
            ? branchTypeHint(entry.schema)
            : {}
        : entry.schema,
      conditions: entry.conditions.filter(
        (condition) => !known.includes(condition),
      ),
    }));
    const firstShape = runtime.find(
      ({ fragment, controlGroup, reference }) =>
        !fragment && !controlGroup && !reference,
    );
    const base =
      firstShape &&
      !template.itemFolds &&
      (firstShape.conditions.length === 0 ||
        (shapes.length === 1 &&
          firstShape.conditions.every(
            ({ depth: host, kind }) => host === depth && kind === 'active',
          )))
        ? firstShape
        : undefined;
    template.isBase = base !== undefined;
    if (base) {
      template.schema = declarations[runtime.indexOf(base)].schema;
      template.schemaPath = base.schemaPath;
    }
    for (const entry of runtime) {
      if (entry === base) {
        numbered.push({
          rank: entry.rank,
          assign: () => {
            template.baseOrder = next();
            template.base = compileFacets(
              entry.schema,
              next,
              append(entry.schemaPath, 'controls'),
            );
            if (entry.conditions.length)
              template.active = {
                expression: conjoinConditions(entry.conditions, depth),
                order: next(),
              };
          },
        });
      } else bind(entry, template, parent, depth);
    }

    if (template.isTerminal) {
      hasTerminals = true;
      building.delete(key);
      return template;
    }
    const common =
      shapes[0]?.conditions.filter((condition) =>
        shapes.every(({ conditions }) => conditions.includes(condition)),
      ) ?? [];
    const childKnown = declarations.some((entry) => entry.reference)
      ? [...known, ...common]
      : known;
    const properties = new Map<ChildName, SchemaDeclaration[]>();
    const tuple = new Map<number, SchemaDeclaration[]>();
    const tailInputs: {
      firstIndex: number;
      inputs: SchemaDeclaration[];
    }[] = [];
    for (const declaration of declarations) {
      if (declaration.controlGroup) continue;
      for (const [index, [key, child]] of Object.entries(
        schemaRecord(declaration.schema.properties ?? {}, 'properties'),
      ).entries()) {
        const inputs = properties.get(key) ?? [];
        properties.set(key, inputs);
        const group = fragmentControls(declaration, depth);
        if (group) inputs.push(group);
        const input = childInput(declaration, 'properties', index, key, child);
        const discriminator = input.conditions.findIndex(
          (condition) =>
            condition.depth === depth && condition.discriminatorName === key,
        );
        if (discriminator >= 0) {
          inputs.push(input, {
            ...input,
            conditions: input.conditions.slice(0, discriminator),
            declarationOnly: true,
          });
        } else inputs.push(input);
      }
      const { prefixItems, items, additionalItems } = declaration.schema;
      const positions =
        prefixItems ?? (Array.isArray(items) ? items : undefined);
      if (positions !== undefined) {
        if (!Array.isArray(positions))
          throw new OutsideReferenceError('prefixItems');
        const keyword = prefixItems === undefined ? 'items' : 'prefixItems';
        positions.forEach((child, index) => {
          const inputs = tuple.get(index) ?? [];
          const group = fragmentControls(declaration, depth);
          if (group) inputs.push(group);
          inputs.push(
            childInput(declaration, keyword, index, String(index), child),
          );
          tuple.set(index, inputs);
        });
      }
      const tail = Array.isArray(items) && prefixItems === undefined;
      const wildcard = tail ? additionalItems : items;
      if (
        wildcard !== undefined &&
        typeof wildcard !== 'boolean' &&
        !Array.isArray(wildcard)
      ) {
        const group = fragmentControls(declaration, depth);
        const declared: SchemaDeclaration[] = group ? [group] : [];
        declared.push({
          schema: schemaRecord(wildcard, tail ? 'additionalItems' : 'items'),
          schemaPath: append(
            declaration.schemaPath,
            tail ? 'additionalItems' : 'items',
          ),
          rank: [
            ...declaration.rank,
            0,
            tail && Array.isArray(items) ? items.length : 0,
          ],
          conditions: declaration.conditions,
          declarationOnly: declaration.declarationOnly,
        });
        tailInputs.push({ firstIndex: positions?.length ?? 0, inputs: declared });
        properties.set(REPEATED_ITEM, [
          ...(properties.get(REPEATED_ITEM) ?? []),
          ...declared,
        ]);
      }
    }
    for (const declaration of declarations)
      bindFields(declaration, properties, depth);
    const groups = readVirtualGroups(
      template,
      [...properties.keys()].filter((key) => typeof key === 'string'),
      depth,
    );
    const virtualViews = groups.map(({ name, schema, members, input }) => {
      const view = build([input], depth + 1, template);
      view.schema = schema;
      view.virtualMembers = members;
      return { name, view };
    });
    bindVirtualMembers(groups, properties);
    for (const [key, inputs] of properties) {
      const child = build(
        inputs,
        depth + 1,
        template,
        childKnown,
        key === REPEATED_ITEM,
      );
      if (key === REPEATED_ITEM) template.items = child;
      else template.properties.set(key, child);
    }
    for (const { name, view } of virtualViews)
      template.properties.set(name, view);
    if (tuple.size) {
      if (template.properties.size)
        throw new OutsideReferenceError('prefixItems');
      template.prefixItems = [...tuple]
        .sort(([a], [b]) => a - b)
        .map(([index, inputs]) => {
          for (const { firstIndex, inputs: declared } of tailInputs)
            if (index >= firstIndex) inputs.push(...declared);
          return build(inputs, depth + 1, template, childKnown, true);
        });
    }
    building.delete(key);
    return template;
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
          entry.controlGroup
            ? entry.schemaPath
            : append(entry.schemaPath, 'controls'),
        );
        if (entry.controlGroup && facets.derived) {
          const { expression } = facets.derived;
          if (entry.element)
            facets.derived.element = {
              ...entry.element,
              argumentCount: expression.paths.length,
            };
          else
            facets.derived.expression = {
              ...expression,
              paths: expression.paths.map((path) => rebaseRead(path, 1)),
            };
        }
        if (entry.controlGroup && typeof facets.unsetOnInactive === 'object') {
          const unset = facets.unsetOnInactive;
          facets.unsetOnInactive = {
            ...unset,
            paths: unset.paths.map((path) => rebaseRead(path, 1)),
          };
        }
        if (entry.controlGroup && facets.interactionRules)
          facets.interactionRules = facets.interactionRules.map((rule) => ({
            ...rule,
            expression: {
              ...rule.expression,
              paths: rule.expression.paths.map((path) => rebaseRead(path, 1)),
            },
          }));
        if (
          Object.keys(facets).length === 0 &&
          (entry.controlGroup ||
            ((target.isBase || fragment) &&
              !Object.keys(schema).some((name) => name !== 'controls')))
        )
          return;
        if (entry.virtualGroupGate !== undefined) {
          const members = (target.virtualMemberFacets ??= new Map());
          members.set(entry.virtualGroupGate, facets);
          return;
        }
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
          (facets.types || hasOwnProperty(facets, 'omitTrailingEmpty'))
        )
          parent.gates.push(gate);
      },
    });
  }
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
    schema: schemaRecord(child, keyword),
    schemaPath: append(append(owner.schemaPath, keyword), key),
    rank: [...owner.rank, 0, index],
    conditions: owner.conditions,
    declarationOnly: owner.declarationOnly,
  };
}
