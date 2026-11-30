import { isArray } from '@winglet/common-utils/filter';

import { getHostDerived } from '../../utils/cache/derivedRecords';
import { mergeSchemaContributions } from '../effectiveSchema';
import { selectEffectiveDeclarations } from '../effectiveSchema';
import type {
  AnalysisContext,
  MutableNode,
  SchemaInput,
} from '../types/analysis';
import type { PropertyDeclaration } from '../types/node';
import type {
  BlueprintNodeKind,
  BlueprintSchemaType,
  SchemaTypeName,
} from '../types/schema';
import { populateNodeChildren } from './utils/children/populateNodeChildren';
import { collectDeclarations } from './utils/declarations/collectDeclarations';
import { resolveNodeStrategy } from './utils/nodeTypes/resolveNodeStrategy';
import { resolveNodeTypes } from './utils/nodeTypes/resolveNodeTypes';
import { getTemplateKey } from './utils/references/getTemplateKey';

/** Static construction has no active gated declaration IDs. */
const NO_ACTIVE_DECLARATION_IDS: readonly number[] = [];

/**
 * Construct schema templates once per authored declaration/gate combination.
 * @param context - Invocation-owned finite graph under construction
 * @param inputs - Contributions to this named slot in total order
 * @param path - First host occurrence used as a relative-template origin
 * @returns One static template, or distinct dynamic-only kind templates
 */
export const buildNodes = (
  context: AnalysisContext,
  inputs: readonly SchemaInput[],
  path: string,
  constructing = context.constructing,
): MutableNode[] => {
  const { key, shape } = getTemplateKey(context, inputs);
  const cached = context.templates.get(key);
  if (cached) {
    if (cached.some((node) => node.path !== path))
      context.hasTemplateAliases = true;
    return cached;
  }
  const recurring = constructing.get(shape);
  const declarations: PropertyDeclaration[] = [];
  for (let index = 0; index < inputs.length; index++) {
    collectDeclarations(
      context,
      inputs[index],
      path,
      undefined,
      undefined,
      declarations,
    );
  }
  const groups = resolveNodeTypes(context, declarations);
  const nodes: MutableNode[] = [];
  for (let index = 0; index < groups.length; index++) {
    const group = groups[index];
    const nonNull: SchemaTypeName[] = [];
    let isNullable = false;
    for (let type = 0; type < group.allowed.length; type++) {
      const allowed = group.allowed[type];
      if (allowed === 'null') isNullable = true;
      else nonNull.push(allowed);
    }
    const schemaType: BlueprintSchemaType =
      nonNull.length > 1 ? Object.freeze(nonNull) : (nonNull[0] ?? 'null');
    const kind: BlueprintNodeKind = isArray(schemaType)
      ? 'union'
      : schemaType === 'integer'
        ? 'number'
        : schemaType;
    const bindUnionChildren =
      kind === 'union' &&
      group.declarations.some(({ schema }) => {
        if (typeof schema === 'boolean') return false;
        return (
          (nonNull.includes('object') && schema.properties !== undefined) ||
          (nonNull.includes('array') &&
            (schema.items !== undefined || schema.prefixItems !== undefined))
        );
      });
    const ownedDeclarations = [];
    const conjunctions = [];
    for (let item = 0; item < group.declarations.length; item++) {
      const declaration = group.declarations[item];
      const owned =
        declaration.scope === 'fragment' &&
        declaration.context === 'declaration' &&
        kind !== 'object' &&
        kind !== 'array' &&
        !bindUnionChildren
          ? {
              ...declaration,
              gates: [...declaration.gates],
              order: [...declaration.order],
              isValidationOnly: true,
            }
          : declaration;
      if (process.env.NODE_ENV !== 'production' && owned !== declaration) {
        Object.freeze(owned.order);
        Object.freeze(owned.gates);
        Object.freeze(owned);
      }
      ownedDeclarations.push(owned);
      if (owned.context === 'conjunction') conjunctions.push(owned);
    }
    const node: MutableNode = {
      id: context.nodes.length,
      path,
      schemaPath: inputs[0].schemaPath,
      kind,
      schemaType,
      isNullable,
      strategy: resolveNodeStrategy(
        context,
        kind,
        group.declarations,
        bindUnionChildren,
      ),
      declarations:
        process.env.NODE_ENV !== 'production'
          ? Object.freeze(ownedDeclarations)
          : ownedDeclarations,
      childEntries: [],
    };
    context.nodes.push(node);
    const effective = mergeSchemaContributions(
      node,
      selectEffectiveDeclarations(
        node,
        NO_ACTIVE_DECLARATION_IDS,
        conjunctions,
      ),
      {
        mode: 'static',
        isAtomic: context.options.isAtomic,
        collect: context.options.collect,
      },
    );
    if (
      ownedDeclarations.length === 1 &&
      ownedDeclarations[0].gates.length === 0 &&
      !node.isNullable &&
      context.options.isAtomic === undefined &&
      context.options.collect === undefined
    ) {
      const declaration = ownedDeclarations[0];
      const schema = declaration.schema;
      if (
        declaration.context === 'conjunction' &&
        declaration.role === 'declaration' &&
        declaration.scope === 'node' &&
        !declaration.isValidationOnly &&
        (typeof schema === 'boolean' ||
          (schema.nullable === undefined &&
            schema.pattern === undefined &&
            !isArray(schema.type)))
      )
        getHostDerived<'defaultEffectiveSchema', typeof effective>(
          node,
        ).defaultEffectiveSchema = effective;
    }
    nodes.push(node);
  }
  context.templates.set(key, nodes);
  if (recurring) context.hasTemplateAliases = true;
  const ancestry = recurring ? new Map(constructing) : constructing;
  if (!recurring) ancestry.set(shape, nodes);
  for (const node of nodes) {
    if (node.strategy !== 'branch') continue;
    const populate = () => {
      populateNodeChildren(context, node, (owner, entries, location) =>
        buildNodes(owner, entries, location, ancestry),
      );
    };
    if (recurring) {
      node.materializeChildren = () => {
        populate();
        delete node.materializeChildren;
        if (process.env.NODE_ENV !== 'production') {
          Object.freeze(node.childEntries);
          Object.freeze(node);
        }
      };
      if (context.isPublished) {
        if (recurring.some((item) => item.hasCandidateDescendants))
          node.hasCandidateDescendants = true;
        if (recurring.some((item) => item.hasKeepDescendants))
          node.hasKeepDescendants = true;
        if (recurring.some((item) => item.hasInactiveValue))
          node.hasInactiveValue = true;
      } else context.recursiveShapes.set(node, recurring);
    } else populate();
  }
  if (!recurring) ancestry.delete(shape);
  return nodes;
};
