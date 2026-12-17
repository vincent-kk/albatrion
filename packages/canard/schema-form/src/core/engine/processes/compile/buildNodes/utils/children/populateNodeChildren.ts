import { REFERENCE_SETTING_PRIORITY } from '../../../../../foundations/utils/selection/referenceSettingPriority';
import { map as mapArray } from '@winglet/common-utils/array';
import { isArray } from '@winglet/common-utils/filter';

import type { Fn } from '@aileron/declare';

import {
  PointerOperator,
  appendSegment,
  joinPointer,
  parsePointerSegments,
  rebasePointer,
} from '@/schema-form/helpers/jsonPointer';
import {
  SCHEMA_TYPE_ARRAY,
  SCHEMA_TYPE_NULL,
  SCHEMA_TYPE_OBJECT,
} from '@/schema-form/constants/jsonSchemaTypes';
import {
  DECLARATION_CONTEXT_CONJUNCTION,
  DECLARATION_ROLE_DECLARATION,
  DECLARATION_SCOPE_FRAGMENT,
} from '@/schema-form/core/engine/foundations/constants/declaration';
import { EDGE_KIND_PREFIX } from '@/schema-form/core/engine/foundations/constants/edgeKind';
import {
  SCHEMA_KEYWORD_PROPERTIES,
} from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

import type {
  AnalysisContext,
  MutableNode,
  SchemaInput,
} from '../../../types/analysis';
import { readSchemaObject } from '../../../utils/analyze/readSchemaObject';
import { descendGateHosts } from '../../../utils/children/descendGateHosts';
import { appendChildEntries } from './appendChildEntries';
import { assertAddressableName } from './assertAddressableName';
import { populateVirtualNodes } from './populateVirtualNodes';
import { collectItemInputs } from './utils/collectItemInputs';
import type { ItemInputs } from './utils/collectItemInputs';
import { collectPropertyInputs } from './utils/collectPropertyInputs';
import { inheritReferencePriority } from './utils/inheritReferencePriority';

/**
 * Bind object properties and array templates without allocating runtime nodes.
 * Host binding memberships are owned even when their templates are shared, so they
 * are frozen in development while the shared templates are not.
 * @param context - Root-local graph and declaration state
 * @param node - Already registered template, allowing recursive back-references
 * @param build - Owner's recursive template constructor
 * @returns Nothing; fills the template's construction-only child lists
 */
export const populateNodeChildren = (
  context: AnalysisContext,
  node: MutableNode,
  build: Fn<
    [context: AnalysisContext, inputs: readonly SchemaInput[], path: string],
    MutableNode[]
  >,
): void => {
  if (node.kind === SCHEMA_TYPE_OBJECT && node.declarations.length === 1) {
    const declaration = node.declarations[0];
    const priority = declaration[REFERENCE_SETTING_PRIORITY];
    const schema = readSchemaObject(declaration.schema);
    if (
      declaration.context === DECLARATION_CONTEXT_CONJUNCTION &&
      declaration.gates.length === 0 &&
      !schema.controls?.fields?.length &&
      schema.properties &&
      typeof schema.properties === 'object'
    ) {
      const base: Pick<SchemaInput, 'context' | 'gates' | 'fragment' | 'role'> = {
        context: declaration.context,
        gates: declaration.gates,
        fragment: context.fragments[declaration.fragmentId],
        role: DECLARATION_ROLE_DECLARATION,
      };
      const propertiesPath = appendSegment(
        declaration.schemaPath,
        SCHEMA_KEYWORD_PROPERTIES,
      );
      const properties = Object.entries(schema.properties);
      for (let index = 0; index < properties.length; index++) {
        const [name, child] = properties[index];
        assertAddressableName(context, declaration.schemaPath, name);
        const path = appendSegment(node.path, name);
        const input: SchemaInput = {
          context: base.context,
          gates: base.gates,
          fragment: base.fragment,
          role: base.role,
          ...(declaration.scope === DECLARATION_SCOPE_FRAGMENT && {
            isDeclaredInFragment: true,
          }),
          schema: child,
          schemaPath: rebasePointer(path, node.path, propertiesPath),
          order: [...declaration.order, 0, index],
          ...priority && inheritReferencePriority(priority, 0),
        };
        appendChildEntries(
          node,
          name,
          path,
          input.schemaPath,
          build(context, [input], path),
        );
      }
      populateVirtualNodes(context, node);
      return;
    }
  }
  const unionKinds = isArray(node.schemaType) ? node.schemaType : [];
  const bindProperties =
    node.kind === SCHEMA_TYPE_OBJECT || unionKinds.includes(SCHEMA_TYPE_OBJECT);
  const bindItems = node.kind === SCHEMA_TYPE_ARRAY || unionKinds.includes(SCHEMA_TYPE_ARRAY);
  const properties = new Map<string, { path: string; inputs: SchemaInput[] }>();
  const collected: ItemInputs = { items: [], tuples: new Map(), tails: [] };
  const { items: itemInputs, tuples, tails: tailInputs } = collected;
  const fieldControls = node.declarations.flatMap((owner) =>
    mapArray(
      readSchemaObject(owner.schema).controls?.fields ?? [],
      (
        entry: { targets: string[] },
        index: number,
      ) => ({ entry, gate: owner.childActiveGates?.[index] }),
    ),
  );
  for (const declaration of node.declarations) {
    const schema = readSchemaObject(declaration.schema);
    if (
      schema.type === SCHEMA_TYPE_NULL ||
      (isArray(schema.type) &&
        schema.type.length === 1 &&
        schema.type[0] === SCHEMA_TYPE_NULL)
    )
      continue;
    const base: Pick<SchemaInput, 'context' | 'gates' | 'fragment' | 'role'> = {
      context: declaration.context,
      gates: declaration.gates,
      fragment: context.fragments[declaration.fragmentId],
      role: DECLARATION_ROLE_DECLARATION,
    };

    if (
      bindProperties &&
      schema.properties &&
      typeof schema.properties === 'object'
    )
      collectPropertyInputs(context, node.path, declaration, schema.properties, base, fieldControls, properties);
    if (bindItems) collectItemInputs(context, declaration, schema, base, collected);
  }
  for (const [index, inputs] of tuples)
    for (const { firstIndex, input } of tailInputs)
      if (index >= firstIndex)
        inputs.push({
          ...input,
          gates: descendGateHosts(input.gates, EDGE_KIND_PREFIX),
        });
  for (const [name, entry] of properties) {
    const { inputs, path } = entry;
    const children = build(context, inputs, path);
    appendChildEntries(node, name, path, inputs[0].schemaPath, children);
  }
  if (itemInputs.length) {
    const itemPath = joinPointer([
      ...parsePointerSegments(node.path),
      PointerOperator.Wildcard,
    ]);
    const candidates = build(context, itemInputs, itemPath);
    node.item = candidates[0];
    if (candidates.length > 1) node.itemCandidates = candidates;
  }

  if (tuples.size) {
    const positions = [...tuples].sort(([left], [right]) => left - right);
    const candidates = mapArray(positions, ([index, inputs]) =>
      build(context, inputs, appendSegment(node.path, index)),
    );
    node.prefixItems = mapArray(candidates, (items) => items[0]);
    let hasPrefixCandidates = false;
    for (let index = 0, count = candidates.length; index < count; index++) {
      const items = candidates[index];

      if (items.length > 1) {
        hasPrefixCandidates = true;
        break;
      }
    }
    if (hasPrefixCandidates) node.prefixItemCandidates = candidates;
  }
  if (process.env.NODE_ENV !== 'production') {
    if (node.itemCandidates) Object.freeze(node.itemCandidates);
    if (node.prefixItemCandidates) {
      for (const candidates of node.prefixItemCandidates)
        Object.freeze(candidates);
      Object.freeze(node.prefixItemCandidates);
    }
    if (node.prefixItems) Object.freeze(node.prefixItems);
  }
  if (bindProperties) populateVirtualNodes(context, node);
};
