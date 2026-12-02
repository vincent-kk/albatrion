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
import { deferNodeChildren } from './utils/children/deferNodeChildren';
import { populateNodeChildren } from './utils/children/populateNodeChildren';
import { collectDeclarations } from './utils/declarations/collectDeclarations';
import { canCompileBranch } from './utils/nodeTypes/canCompileBranch';
import { hasUnionChildren } from './utils/nodeTypes/hasUnionChildren';
import { installDeclarationRows } from './utils/nodeTypes/installDeclarationRows';
import { proveTerminalByDeclaration } from './utils/nodeTypes/proveTerminalByDeclaration';
import { readNodeType } from './utils/nodeTypes/readNodeType';
import { recordStrategyVote } from './utils/nodeTypes/recordStrategyVote';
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
    const { kind, schemaType, isNullable } = readNodeType(group.allowed);
    const bindUnionChildren =
      kind === 'union' && hasUnionChildren(group.allowed, group.declarations);
    const ownedDeclarations = [];
    const conjunctions = [];
    for (let item = 0; item < group.declarations.length; item++) {
      const declaration = group.declarations[item];
      recordStrategyVote(context, declaration, group.allowed);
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
      if (process.env.NODE_ENV !== 'production') {
        Object.freeze(declaration);
        if (owned !== declaration) {
          Object.freeze(owned.order);
          Object.freeze(owned.gates);
          Object.freeze(owned);
        }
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
    if (kind === 'union')
      Object.defineProperty(node, 'hasUnionLayoutChildren', {
        value: bindUnionChildren,
      });
    const terminalDeclarationProof =
      proveTerminalByDeclaration(ownedDeclarations);
    if (terminalDeclarationProof)
      Object.defineProperty(node, 'terminalDeclarationProof', {
        value: terminalDeclarationProof,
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
    if (!canCompileBranch(node)) continue;
    const populate = (draft: MutableNode) => {
      populateNodeChildren(context, draft, (owner, entries, location) =>
        buildNodes(owner, entries, location, ancestry),
      );
    };
    if (recurring) {
      deferNodeChildren(context, node, populate);
      if (context.isPublished) {
        if (recurring.some((item) => item.hasCandidateDescendants))
          node.hasCandidateDescendants = true;
        if (recurring.some((item) => item.hasKeepDescendants))
          node.hasKeepDescendants = true;
        if (recurring.some((item) => item.hasInactiveValue))
          node.hasInactiveValue = true;
      } else context.recursiveShapes.set(node, recurring);
    } else populate(node);
  }
  if (!recurring) ancestry.delete(shape);
  return nodes;
};
