import { suppliesReferenceMetadata } from './conjoinSelectedConstraints';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import { OutsideReferenceError } from './OutsideReferenceError';
import { append } from './append';
import { comparePosition } from './comparePosition';
import { type ConditionProvider, compileCondition } from './compileCondition';
import { assertKindEvidence } from './compileSchema/assertKindEvidence';
import { assertStaticConflicts } from './compileSchema/assertStaticConflicts';
import { bindFields } from './compileSchema/bindFields';
import { bindVirtualMembers } from './compileSchema/bindVirtualMembers';
import { bindWatches } from './compileSchema/bindWatches';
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
import { localReferences } from './compileSchema/localReferences';
import { readAuthoredKinds } from './compileSchema/readAuthoredKinds';
import { readDeclarationTypes } from './compileSchema/readDeclarationTypes';
import { readItemCandidateKind } from './compileSchema/readItemCandidateKind';
import { readVirtualGroups } from './compileSchema/readVirtualGroups';
import { rebaseRead } from './compileSchema/rebaseRead';
import { schemaRecord } from './compileSchema/schemaRecord';
import {
  REPEATED_ITEM,
  type TargetOverlay,
} from './compileSchema/targetOverlay';
import type {
  Facets,
  Gate,
  Schema,
  Strategy,
  TerminalVerdict,
  Value,
} from './types';

/** Deferred allocation of a numeric identity after rank comparison. */
interface NumberedDeclaration {
  /** Lexicographic order key. */
  rank: number[];
  /** Installs the next stable identity or set of facet identities. */
  assign: () => void;
}

/** Kind of parent edge contributing one step to a relative condition coordinate. */
type FrameEdge = 'property' | 'item' | 'prefix' | 'virtual';

/** Data edge at which one child's declarations are gathered. */
type ChildName = string | typeof REPEATED_ITEM;

/**
 * Compile authored declarations and their condition conjunctions independently.
 * @param schema - Authored schema at the root of the form.
 * @param conditionProvider - Pure predicate compiler for JSON Schema conditions.
 * @param terminalVerdict - Fixed mount verdict by authored declaration.
 * @returns Template graph containing structure, declarations and scoped reads.
 */
export function compileSchema(
  schema: Schema,
  conditionProvider: ConditionProvider = compileCondition,
  terminalVerdict?: TerminalVerdict,
): CompiledTemplate {
  const numbered: NumberedDeclaration[] = [];
  const deferred = new WeakSet<CompiledTemplate>();
  const authoredOrders = new Map<string, number[]>();
  let isRecursive = false;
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
  assignDeclarations();
  if (isRecursive) root.isRecursive = true;
  if (hasTerminals) root.hasTerminals = true;
  bindWatches(root, deferred);
  return root;

  /** Assign every newly materialized declaration in authored order. */
  function assignDeclarations(): void {
    const pending = numbered.splice(0);
    pending.sort((left, right) => comparePosition(left.rank, right.rank));
    for (const { assign } of pending) assign();
  }

  /**
   * Reuse authored rule identities across relative variants of a recursive shape.
   * @param address - Frame address before specializing the recursive guards.
   * @param slot - Stable contribution and facet position within that shape.
   * @returns Ordered allocator for the same sequence of authored rule identities.
   */
  function numberAuthoredRules(address: string, slot: string): () => number {
    const key = JSON.stringify([address, slot]);
    const existing = authoredOrders.get(key);
    const assigned = existing ?? [];
    if (!existing) authoredOrders.set(key, assigned);
    let index = 0;
    return () => (assigned[index++] ??= next());
  }

  /**
   * Collect every schema contribution to one occurrence before binding children.
   * @param inputs - Contributions from enclosing object, list or tuple declarations.
   * @param depth - Data depth of the slot being compiled.
   * @param parent - Immediate owner of this field's gate bindings.
   * @param known - Conditions already guaranteed by the admission of an enclosing field.
   * @param isItem - This is a repeated or fixed positional item place.
   * @param ancestors - Templates and authored shapes active on this structural chain.
   * @param edges - Edge kinds from the root through this target.
   * @param address - Stable structural address used to number rules.
   * @returns A template reused for occurrences at the same compiled edge.
   */
  function build(
    inputs: SchemaDeclaration[],
    depth: number,
    parent?: CompiledTemplate,
    known: readonly ScopedCondition[] = [],
    isItem = false,
    ancestors = {
      templates: new Map<string, CompiledTemplate>(),
      shapes: new Map<string, string>(),
    },
    edges: readonly FrameEdge[] = [],
    address = '',
  ): CompiledTemplate {
    const locations = inputs.map(({ schemaPath }) => schemaPath);
    const shape = JSON.stringify([...new Set(locations)].sort());
    const key = JSON.stringify([
      locations,
      inputs.map(({ conditions }) =>
        conditions.map((gate) => relativeCondition(gate, edges)),
      ),
    ]);
    const recursive = ancestors.templates.get(key);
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
    const source = declarations.find((entry) => !entry.controlGroup);
    if (!source) throw new OutsideReferenceError('properties');
    if (edges.at(-1) !== 'virtual') {
      assertKindEvidence(source, inputs, declarations, resolveReference);
      assertStaticConflicts(inputs, declarations, resolveReference);
    }
    const template: CompiledTemplate = {
      schema: inputs[0].schema,
      schemaPath: inputs[0].schemaPath,
      order: -1,
      base: {},
      isBase: false,
      properties: new Map(),
      gates: [],
      declarations,
      ...(declarations.some(({ schema, fragment }) =>
        !fragment && schemaRecord(schema.controls ?? {}, 'controls').derived !== undefined,
      ) && { hasDerivedTarget: true }),
      staticNodeTypes: readAuthoredKinds(
        inputs,
        declarations,
        resolveReference,
      ),
    };
    template.layoutChildren = declarations.flatMap(({ schema, schemaPath }) => {
      const types = readDeclarationTypes(schema);
      const routes: NonNullable<CompiledTemplate['layoutChildren']>[number][] =
        [];
      if (schema.properties !== undefined)
        routes.push({ kind: 'object', path: schemaPath, types });
      if (schema.items !== undefined || schema.prefixItems !== undefined)
        routes.push({ kind: 'array', path: schemaPath, types });
      return routes;
    });
    const origin = ancestors.shapes.get(shape);
    const recurring = origin !== undefined;
    const orderAddress = origin ?? address;
    const numberRule = (slot: string) =>
      numberAuthoredRules(orderAddress, slot);
    const holder = inputs.find(({ schema }) => schema.$ref !== undefined);
    if (holder)
      Object.defineProperty(template, 'recursionKey', {
        value: holder.schemaPath,
      });
    if (recurring) isRecursive = true;
    template.schema = source.schema;
    template.schemaPath = source.schemaPath;
    numbered.push({
      rank: source.rank,
      assign: () => {
        template.order = numberRule('field')();
      },
    });
    const shapes = declarations.filter(
      ({ fragment, controlGroup, reference }) =>
        !fragment && !controlGroup && !reference,
    );
    let hasSeveralItemKinds = false;
    if (isItem) {
      const kinds = [...shapes]
        .sort((left, right) => comparePosition(left.rank, right.rank))
        .map((candidate) =>
          readItemCandidateKind(candidate, resolveReference, next),
        );
      const first = kinds[0];
      template.inactiveItemKind =
        first === 'object' || first === 'array' ? first : 'leaf';
      hasSeveralItemKinds =
        new Set(kinds.filter((kind) => kind !== undefined)).size > 1 &&
        shapes.every(({ conditions }) => conditions.length > 0);
    }
    const runtime = declarations.map((entry) => {
      const hasPotentialFacets =
        !entry.admissionOnly && !(entry.declarationOnly && entry.fragment);
      const scope: Facets['scope'] = entry.admissionOnly
        ? 'admission-only'
        : entry.declarationOnly && !entry.fragment
          ? entry.reference
            ? 'sole-overlay'
            : 'sole-shape'
          : entry.fragment || entry.controlGroup || entry.reference
            ? undefined
            : 'shape';
      const types = readDeclarationTypes(entry.schema);
      const isContainer = (types ?? template.staticNodeTypes)?.some(
        (type) => type === 'object' || type === 'array',
      );
      const strategyStatement = entry.controlGroup
        ? undefined
        : compileTerminal(
            entry.schema,
            entry.schemaPath,
            isContainer ? terminalVerdict : undefined,
          );
      return {
        ...entry,
        scope,
        hasPotentialFacets,
        strategyStatement: hasPotentialFacets ? strategyStatement : undefined,
        schema: hasPotentialFacets ? entry.schema : {},
        conditions: entry.conditions.filter(
          (condition) => !known.includes(condition),
        ),
      };
    });
    const firstShape = runtime.find(
      ({ fragment, controlGroup, reference }) =>
        !fragment && !controlGroup && !reference,
    );
    const base =
      firstShape &&
      !hasSeveralItemKinds &&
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
    for (const [index, entry] of runtime.entries()) {
      const numberEntry = (slot: string) =>
        numberRule(JSON.stringify([entry.schemaPath, index, slot]));
      if (entry === base) {
        numbered.push({
          rank: entry.rank,
          assign: () => {
            template.baseOrder = numberEntry('base')();
            template.base = compileFacets(
              entry.schema,
              numberEntry('facets'),
              append(entry.schemaPath, 'controls'),
            );
            template.base.schema = entry.hasPotentialFacets
              ? template.schema
              : entry.schema;
            if (entry.referencePriority && suppliesReferenceMetadata(entry.schema))
              template.base.referencePriority = entry.referencePriority;
            if (entry.scope) template.base.scope = entry.scope;
            if (entry.strategyStatement)
              template.base.strategyStatement = entry.strategyStatement;
            if (template.base.types)
              template.base.typeSchemaPath = entry.schemaPath;
            if (entry.conditions.length)
              template.active = {
                expression: conjoinConditions(entry.conditions, depth),
                order: numberEntry('selection')(),
              };
          },
        });
      } else bind(entry, template, parent, depth, numberEntry);
    }

    if (
      runtime.some(({ strategyStatement }) => strategyStatement === 'terminal')
    )
      hasTerminals = true;
    const admitting = runtime.filter(
      ({ fragment, controlGroup, reference }) =>
        !fragment && !controlGroup && !reference,
    );
    if (
      admitting.length > 0 &&
      runtime.some(
        ({ strategyStatement, conditions, scope }) =>
          strategyStatement === 'terminal' &&
          ((scope !== 'sole-shape' && scope !== 'sole-overlay') ||
            admitting.filter(({ admissionOnly }) => !admissionOnly).length ===
              1) &&
          admitting.every((shape) =>
            conditions.every((condition) =>
              shape.conditions.includes(condition),
            ),
          ),
      ) &&
      !runtime.some(({ strategyStatement }) => strategyStatement === 'branch')
    ) {
      template.isTerminal = true;
    }
    const scope = recurring
      ? {
          templates: new Map(ancestors.templates),
          shapes: new Map(ancestors.shapes),
        }
      : ancestors;
    if (recurring) {
      deferred.add(template);
      for (const name of ['properties', 'prefixItems', 'items'] as const)
        Object.defineProperty(template, name, {
          configurable: true,
          get() {
            const properties = new Map<string, CompiledTemplate>();
            Object.defineProperty(template, 'properties', {
              configurable: true,
              enumerable: true,
              writable: true,
              value: properties,
            });
            delete template.prefixItems;
            delete template.items;
            deferred.delete(template);
            populate();
            assignDeclarations();
            bindWatches(template, deferred);
            return template[name];
          },
        });
    } else populate();
    return template;

    /** Compile children while retaining the ancestor keys that this edge can return to. */
    function populate(): void {
      scope.templates.set(key, template);
      scope.shapes.set(shape, orderAddress);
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
          const input = childInput(
            declaration,
            'properties',
            index,
            key,
            child,
          );
          const discriminator = input.conditions.findIndex(
            (condition) =>
              condition.depth === depth && condition.discriminatorName === key,
          );
          if (discriminator >= 0) {
            inputs.push(input, {
              ...input,
              conditions: input.conditions.slice(0, discriminator),
              declarationOnly: true,
              admissionOnly: true,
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
            ...(declaration.referencePriority && {
              referencePriority: {
                ...declaration.referencePriority,
                rank: [...declaration.referencePriority.rank, 0, tail && Array.isArray(items) ? items.length : 0],
              },
            }),
            conditions: declaration.conditions,
            declarationOnly: declaration.declarationOnly,
          });
          tailInputs.push({
            firstIndex: positions?.length ?? 0,
            inputs: declared,
          });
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
        const view = build(
          [input],
          depth + 1,
          template,
          [],
          false,
          scope,
          [...edges, 'virtual'],
          append(orderAddress, 'virtual:' + name),
        );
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
          scope,
          [...edges, key === REPEATED_ITEM ? 'item' : 'property'],
          append(
            orderAddress,
            key === REPEATED_ITEM ? 'item' : 'property:' + key,
          ),
        );
        if (key === REPEATED_ITEM) template.items = child;
        else template.properties.set(key, child);
      }
      for (const { name, view } of virtualViews)
        template.properties.set(name, view);
      if (tuple.size) {
        template.prefixItems = [...tuple]
          .sort(([left], [right]) => left - right)
          .map(([index, inputs]) => {
            for (const { firstIndex, inputs: declared } of tailInputs)
              if (index >= firstIndex) inputs.push(...declared);
            return build(
              inputs,
              depth + 1,
              template,
              childKnown,
              true,
              scope,
              [...edges, 'prefix'],
              append(orderAddress, 'prefix:' + index),
            );
          });
      }
      scope.templates.delete(key);
      if (!recurring) scope.shapes.delete(shape);
    }
  }

  /**
   * Encode one condition relative to its target, including the owner prerequisites.
   * @param gate - Authored condition scoped to an occurrence.
   * @param edges - Edge kinds from the root through this target.
   * @returns The clause and its relative host.
   */
  function relativeCondition(
    gate: ScopedCondition,
    edges: readonly FrameEdge[],
  ): unknown {
    return [
      gate.kind,
      gate.schemaPath,
      gate.isNegated === true,
      edges.slice(gate.depth),
      gate.appliesWhen?.map((parent) => relativeCondition(parent, edges)),
    ];
  }

  /**
   * Materialize one contribution as a guard over its target rather than its subtree.
   * @param entry - Authored schema or addressed controls.
   * @param target - Slot receiving the contribution.
   * @param parent - Template exposing the target's possible type and output flags.
   * @param depth - Target depth, used to rebase condition reads.
   * @param numberEntry - Stable sequence of authored rule identities for this entry.
   */
  function bind(
    entry: SchemaDeclaration & {
      strategyStatement?: Strategy;
      scope?: Facets['scope'];
    },
    target: CompiledTemplate,
    parent: CompiledTemplate | undefined,
    depth: number,
    numberEntry: (slot: string) => () => number,
  ): void {
    numbered.push({
      rank: entry.rank,
      assign: () => {
        const { schema, fragment, conditions } = entry;
        const facets = compileFacets(
          fragment ? { ...schema, controls: {} } : schema,
          numberEntry('facets'),
          entry.controlGroup
            ? entry.schemaPath
            : append(entry.schemaPath, 'controls'),
        );
        if (entry.strategyStatement)
          facets.strategyStatement = entry.strategyStatement;
        if (entry.scope) facets.scope = entry.scope;
        if (facets.types) facets.typeSchemaPath = entry.schemaPath;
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
        if (entry.controlGroup && facets.flags)
          facets.flags = facets.flags.map((control) => ({
            ...control,
            hostClimb: 1,
          }));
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
        if (entry.referencePriority && suppliesReferenceMetadata(schema))
          facets.referencePriority = entry.referencePriority;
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
          order: numberEntry('selection')(),
          condition: conjoinConditions(conditions, depth),
          branches: [[patch], []],
        };
        target.gates.push(gate);
        if (
          parent &&
          parent !== target &&
          (hasOwnProperty(schema, 'type') ||
            hasOwnProperty(facets, 'omitTrailingEmpty'))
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
    schema: child === false ? {} : schemaRecord(child, keyword),
    schemaPath: append(append(owner.schemaPath, keyword), key),
    rank: [...owner.rank, 0, index],
    ...(owner.referencePriority && {
      referencePriority: {
        ...owner.referencePriority,
        rank: [...owner.referencePriority.rank, 0, keyword === 'properties' ? 0 : index],
      },
    }),
    conditions: owner.conditions,
    declarationOnly: owner.declarationOnly,
  };
}
