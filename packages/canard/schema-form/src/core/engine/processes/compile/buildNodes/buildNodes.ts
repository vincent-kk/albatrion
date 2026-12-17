import { isArray } from '@winglet/common-utils/filter';

import {
  NODE_STRATEGY_TERMINAL,
} from '@/schema-form/constants/fieldNodeStrategies';
import { NODE_TYPE_UNION } from '@/schema-form/constants/fieldNodeTypes';
import {
  SCHEMA_TYPE_ARRAY,
  SCHEMA_TYPE_OBJECT,
} from '@/schema-form/constants/jsonSchemaTypes';
import {
  EFFECTIVE_SCHEMA_MODE_STATIC,
} from '@/schema-form/core/engine/processes/compile/constants/effectiveSchemaMode';
import {
  NODE_PROPERTY_HAS_UNION_LAYOUT_CHILDREN,
  NODE_PROPERTY_STRATEGY_CAPABILITY,
} from '@/schema-form/core/engine/processes/compile/buildNodes/constants/nodeProperties';
import {
  DECLARATION_CONTEXT_CONJUNCTION,
  DECLARATION_CONTEXT_DECLARATION,
  DECLARATION_ROLE_DECLARATION,
  DECLARATION_SCOPE_FRAGMENT,
  DECLARATION_SCOPE_NODE,
} from '@/schema-form/core/engine/foundations/constants/declaration';

import { getHostDerived } from '../../../foundations/utils/cache/derivedRecords';
import { readNodeType } from '../../../foundations/utils/nodeIdentity/readNodeType';
import {
  mergeSchemaContributions,
  selectEffectiveDeclarations,
} from '../effectiveSchema';
import type {
  AnalysisContext,
  MutableNode,
  SchemaInput,
} from '../types/analysis';
import type { PropertyDeclaration } from '../../../structures/blueprint';
import { createOpaqueSourceLayout } from './utils/children/createOpaqueSourceLayout';
import { deferNodeChildren } from './utils/children/deferNodeChildren';
import { populateNodeChildren } from './utils/children/populateNodeChildren';
import { collectDeclarations } from './utils/declarations/collectDeclarations';
import { hasUnionChildren } from './utils/nodeTypes/hasUnionChildren';
import { installDeclarationRows } from './utils/nodeTypes/installDeclarationRows';
import { readStrategyCapability } from './utils/nodeTypes/readStrategyCapability';
import { recordStrategyVote } from './utils/nodeTypes/recordStrategyVote';
import { resolveNodeTypes } from './utils/nodeTypes/resolveNodeTypes';
import { validateIntrinsicTerminalOptions } from './utils/nodeTypes/validateIntrinsicTerminalOptions';
import { getTemplateKey } from './utils/references/getTemplateKey';

/** A terminal union can still store an opaque object or array. */
function hasOpaqueUnion(node: MutableNode): boolean {
  return node.kind === NODE_TYPE_UNION && isArray(node.schemaType) &&
    (node.schemaType.includes(SCHEMA_TYPE_OBJECT) || node.schemaType.includes(SCHEMA_TYPE_ARRAY));
}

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
  if (cached) return cached;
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
    const { kind, schemaType, isNullable } = readNodeType(group.allowed);
    const bindUnionChildren =
      kind === NODE_TYPE_UNION && hasUnionChildren(group.allowed, group.declarations);
    const ownedDeclarations = new Array<PropertyDeclaration>(
      group.declarations.length,
    );
    const conjunctions = [];
    for (let item = 0; item < group.declarations.length; item++) {
      const declaration = group.declarations[item];
      recordStrategyVote(context, declaration, group.allowed);
      const owned =
        declaration.scope === DECLARATION_SCOPE_FRAGMENT &&
        declaration.context === DECLARATION_CONTEXT_DECLARATION &&
        kind !== SCHEMA_TYPE_OBJECT &&
        kind !== SCHEMA_TYPE_ARRAY &&
        !bindUnionChildren
          ? {
              ...declaration,
              gates: [...declaration.gates],
              order: [...declaration.order],
              isValidationOnly: true,
            }
          : declaration;
      if (process.env.NODE_ENV !== 'production') {
        Object.freeze(declaration);
        if (owned !== declaration) {
          Object.freeze(owned.order);
          Object.freeze(owned.gates);
          Object.freeze(owned);
        }
      }
      ownedDeclarations[item] = owned;
      if (owned.context === DECLARATION_CONTEXT_CONJUNCTION) conjunctions.push(owned);
    }
    validateIntrinsicTerminalOptions(
      context,
      kind,
      group.declarations,
      bindUnionChildren,
    );
    const node: MutableNode = {
      id: context.nodes.length,
      path,
      schemaPath: inputs[0].schemaPath,
      kind,
      schemaType,
      isNullable,
      strategyCapability: readStrategyCapability({
        kind,
        hasUnionLayoutChildren: bindUnionChildren,
        declarations: ownedDeclarations,
      }),
      declarations:
        process.env.NODE_ENV !== 'production'
          ? Object.freeze(ownedDeclarations)
          : ownedDeclarations,
      childEntries: [],
    };
    Object.defineProperty(node, NODE_PROPERTY_STRATEGY_CAPABILITY, {
      enumerable: false,
    });
    Object.defineProperty(node, 'authoredTypes', {
      value: Object.freeze(group.allowed),
    });
    if (kind === NODE_TYPE_UNION)
      Object.defineProperty(node, NODE_PROPERTY_HAS_UNION_LAYOUT_CHILDREN, {
        value: bindUnionChildren,
      });
    installDeclarationRows(context, node, bindUnionChildren);
    context.nodes.push(node);
    const effective = mergeSchemaContributions(
      node,
      selectEffectiveDeclarations(
        node,
        NO_ACTIVE_DECLARATION_IDS,
        conjunctions,
      ),
      {
        mode: EFFECTIVE_SCHEMA_MODE_STATIC,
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
        declaration.context === DECLARATION_CONTEXT_CONJUNCTION &&
        declaration.role === DECLARATION_ROLE_DECLARATION &&
        declaration.scope === DECLARATION_SCOPE_NODE &&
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
  const ancestry = recurring ? new Map(constructing) : constructing;
  if (!recurring) ancestry.set(shape, nodes);
  for (const node of nodes) {
    if (node.strategyCapability.kind === NODE_STRATEGY_TERMINAL) {
      if (node.kind === SCHEMA_TYPE_OBJECT || node.kind === SCHEMA_TYPE_ARRAY || hasOpaqueUnion(node))
        Object.defineProperty(node, 'readOpaqueSourceLayout', {
          value: createOpaqueSourceLayout(context, node),
        });
      continue;
    }
    const populate = (draft: MutableNode) => {
      populateNodeChildren(context, draft, (owner, entries, location) =>
        buildNodes(owner, entries, location, ancestry),
      );
    };
    if (recurring) {
      deferNodeChildren(context, node, populate);
      if (!context.isPublished) context.hasRecursiveShapes = true;
    } else populate(node);
  }
  if (!recurring) ancestry.delete(shape);
  return nodes;
};
