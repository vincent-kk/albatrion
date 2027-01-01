import {
  NODE_STRATEGY_TERMINAL,
} from '@/schema-form/constants/fieldNodeStrategies';
import { NODE_TYPE_UNION } from '@/schema-form/constants/fieldNodeTypes';
import { KEY_JOIN_SEPARATOR } from '@/schema-form/core/engine/foundations/constants/cacheKey';
import {
  SCHEMA_TYPE_ARRAY,
  SCHEMA_TYPE_OBJECT,
} from '@/schema-form/constants/jsonSchemaTypes';
import {
  EFFECTIVE_SCHEMA_MODE_STATIC,
} from '@/schema-form/core/engine/processes/compile/constants/effectiveSchemaMode';
import {
  NODE_PROPERTY_HAS_UNION_LAYOUT_CHILDREN,
  NODE_PROPERTY_READ_LAYOUT_PLACES,
  NODE_PROPERTY_REBIND,
  NODE_PROPERTY_STRATEGY_CAPABILITY,
} from '@/schema-form/core/engine/processes/compile/buildNodes/constants/nodeProperties';

import {
  CONTAINER_KIND_MASK,
  foldAllowedTypes,
} from '../../../foundations/utils/nodeIdentity/foldAllowedTypes';
import { readNodeType } from '../../../foundations/utils/nodeIdentity/readNodeType';
import {
  mergeSchemaContributions,
  selectEffectiveDeclarations,
} from '../effectiveSchema';
import type {
  AnalysisContext,
  MutableNode,
  SchemaInput,
  ConstructionPath,
} from '../types/analysis';
import type { PropertyDeclaration } from '../../../structures/blueprint';
import { deferNodeChildren } from './utils/children/deferNodeChildren';
import { populateNodeChildren } from './utils/children/populateNodeChildren';
import { rebindNode } from './utils/children/rebindNode';
import { noteLayoutPlaces } from './utils/children/layout/noteLayoutPlaces';
import { readLayoutPlaces } from './utils/children/layout/readLayoutPlaces';
import { collectDeclarations } from './utils/declarations/collectDeclarations';
import { createSlot } from './utils/declarations/createSlot';
import { sealSlot } from './utils/declarations/sealSlot';
import { hasUnionChildren } from './utils/nodeTypes/hasUnionChildren';
import { installDeclarationRows } from './utils/nodeTypes/installDeclarationRows';
import { readStrategyCapability } from './utils/nodeTypes/readStrategyCapability';
import { resolveNodeTypes } from './utils/nodeTypes/resolveNodeTypes';
import { validateIntrinsicTerminalOptions } from './utils/nodeTypes/validateIntrinsicTerminalOptions';
import { describeArrangement } from './utils/references/describeArrangement';
import { getTemplateKey } from './utils/references/getTemplateKey';
import { isRecurring } from './utils/references/isRecurring';
import { layOutTemplates } from './utils/layOutTemplates';
import { ownDeclarations } from './utils/declarations/ownDeclarations';
import { recordAlternatives } from './utils/declarations/recordAlternatives';
import { retainDefaultSchema } from './utils/declarations/retainDefaultSchema';
import { settleEvidence } from './utils/declarations/settleEvidence';

/** Static construction has no active gated declaration IDs. */
const NO_ACTIVE_DECLARATION_IDS: readonly number[] = [];

/**
 * Construct schema templates once per authored declaration/gate combination.
 * @param context - Invocation-owned finite graph under construction
 * @param inputs - Contributions to this named slot in total order
 * @param path - First host occurrence used as a relative-template origin
 * @param way - The templates that hold this slot; absent for the root
 * @returns One static template, or distinct dynamic-only kind templates
 */
export const buildNodes = (
  context: AnalysisContext,
  inputs: readonly SchemaInput[],
  path: string,
  way?: ConstructionPath,
): MutableNode[] => {
  const identity = getTemplateKey(context, inputs);
  const { key } = identity;
  const cached = context.templates.get(key);
  if (cached) {
    context.built?.push(cached);
    return cached;
  }
  const slot = createSlot(path);
  const brought = inputs.map((input) =>
    collectDeclarations(context, slot, input),
  );
  const declarations = sealSlot(context, slot);
  recordAlternatives(context, declarations);
  noteLayoutPlaces(context, slot, brought, inputs);
  const groups = settleEvidence(
    context,
    declarations,
    resolveNodeTypes(context, declarations, way === undefined),
  );
  const nodes: MutableNode[] = [];
  for (let index = 0; index < groups.length; index++) {
    const group = groups[index];
    const { kind, schemaType, isNullable } = readNodeType(group.allowedTypes);
    const bindUnionChildren =
      kind === NODE_TYPE_UNION && hasUnionChildren(group.allowedTypes, group.declarations);
    const { ownedDeclarations, conjunctions } = ownDeclarations(
      group,
      kind !== SCHEMA_TYPE_OBJECT &&
        kind !== SCHEMA_TYPE_ARRAY &&
        !bindUnionChildren,
    );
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
      }, context.declarationOwners),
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
      value: Object.freeze(group.allowedTypes),
    });
    if (group.staticTypes)
      Object.defineProperty(node, 'staticTypes', { value: Object.freeze(group.staticTypes) });
    if (group.givers)
      Object.defineProperty(node, 'kindGivers', { value: Object.freeze(group.givers) });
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
    retainDefaultSchema(context, node, effective);
    nodes.push(node);
  }
  context.templates.set(key, nodes);
  context.templateInputs.set(nodes, inputs);
  context.built?.push(nodes);
  // The children of a leaf wait for nothing. The root goes on, because the layout of the whole form begins with it.
  if (
    way &&
    nodes.every(
      ({ strategyCapability }) =>
        strategyCapability.kind === NODE_STRATEGY_TERMINAL,
    )
  )
    return nodes;
  const { shape, variant, arrangement: declared } = describeArrangement(
    inputs,
    identity,
  );
  const containers =
    CONTAINER_KIND_MASK &
    foldAllowedTypes(groups.flatMap(({ allowedTypes }) => allowedTypes));
  // Conditions and the order decide which nodes a slot has, and the arrangement tells only whether there are any.
  const arrangement = [declared, containers].join(KEY_JOIN_SEPARATOR);
  const here: ConstructionPath = { shape, variant, above: way };
  const isRecursive = isRecurring(context, here, way);
  for (const node of nodes) {
    if (node.strategyCapability.kind === NODE_STRATEGY_TERMINAL) continue;
    let order: { places: ReturnType<typeof readLayoutPlaces> } | undefined;
    const readPlaces = () =>
      (order ??= { places: readLayoutPlaces(context, node.declarations) })
        .places;
    const populate = (draft: MutableNode) => {
      populateNodeChildren(
        context,
        draft,
        (owner, entries, location) =>
          buildNodes(owner, entries, location, here),
        readPlaces,
      );
    };
    Object.defineProperty(node, NODE_PROPERTY_READ_LAYOUT_PLACES, {
      value: readPlaces,
    });
    Object.defineProperty(node, NODE_PROPERTY_REBIND, {
      value: (own: readonly PropertyDeclaration[]) =>
        rebindNode(context, node, own, populate),
    });
    if (context.isPublished) deferNodeChildren(context, node, populate);
    else
      context.layouts.set(node, {
        shape,
        variant,
        arrangement,
        isRecurring: isRecursive,
        populate,
        siblings: nodes,
        built: [],
      });
  }
  if (!way) layOutTemplates(context, nodes);
  return nodes;
};
