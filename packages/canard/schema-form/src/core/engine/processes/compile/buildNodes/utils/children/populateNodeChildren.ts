import { map as mapArray } from '@winglet/common-utils/array';
import { isArray } from '@winglet/common-utils/filter';

import type { Fn } from '@aileron/declare';

import { SCHEMA_TYPE_ARRAY, SCHEMA_TYPE_OBJECT } from '@/schema-form/constants/jsonSchemaTypes';
import {
  DECLARATION_ROLE_DECLARATION,
} from '@/schema-form/core/engine/foundations/constants/declaration';
import { EDGE_KIND_PREFIX } from '@/schema-form/core/engine/foundations/constants/edgeKind';

import type { PropertyDeclaration } from '../../../../../structures/blueprint';
import type {
  AnalysisContext,
  MutableNode,
  SchemaInput,
} from '../../../types/analysis';
import { readSchemaObject } from '../../../utils/analyze/readSchemaObject';
import { descendGateHosts } from '../../../utils/children/descendGateHosts';
import { readEntryGate } from '../../../utils/children/readEntryGate';
import { appendChildEntries } from './appendChildEntries';
import { arrangeProperties } from './layout/arrangeProperties';
import { readLayoutPlaces } from './layout/readLayoutPlaces';
import { populateVirtualNodes } from './populateVirtualNodes';
import { collectItemInputs } from './utils/collectItemInputs';
import type { ItemInputs } from './utils/collectItemInputs';
import { collectPropertyInputs } from './utils/collectPropertyInputs';
import { bindArrayItems } from './populateNodeChildren/bindArrayItems';
import { indexChildGates } from './populateNodeChildren/indexChildGates';
import { listChildGates } from './populateNodeChildren/listChildGates';
import { nameChildren } from './populateNodeChildren/nameChildren';
import { orderGivers } from './populateNodeChildren/orderGivers';
import { populateSoleDeclaration } from './populateNodeChildren/populateSoleDeclaration';

/** What every child of a declaration inherits from it. */
type InheritedFacts = Pick<
  SchemaInput,
  'context' | 'gates' | 'fragment' | 'role' | 'layoutPlace' | 'isMovable'
>;

/** Only what stands in an open alternative asks what holds it. */
const NO_HOLDERS: ReadonlyMap<number, PropertyDeclaration> = new Map();

/**
 * Bind object properties and array templates without allocating runtime nodes.
 * Host binding memberships are owned even when their templates are shared, so they
 * are frozen in development while the shared templates are not.
 * @param context - Root-local graph and declaration state
 * @param node - Already registered template, allowing recursive back-references
 * @param build - Owner's recursive template constructor
 * @param readPlaces - Reads the places at which the declarations lay out their fields (`readLayoutPlaces`)
 * @returns Nothing; fills the template's construction-only child lists
 */
export const populateNodeChildren = (
  context: AnalysisContext,
  node: MutableNode,
  build: Fn<
    [context: AnalysisContext, inputs: readonly SchemaInput[], path: string],
    MutableNode[]
  >,
  readPlaces: Fn<[], ReturnType<typeof readLayoutPlaces>> = () =>
    readLayoutPlaces(context, node.declarations),
): void => {
  if (populateSoleDeclaration(context, node, build)) return;
  const unionKinds = isArray(node.schemaType) ? node.schemaType : [];
  const bindProperties =
    node.kind === SCHEMA_TYPE_OBJECT || unionKinds.includes(SCHEMA_TYPE_OBJECT);
  const bindItems = node.kind === SCHEMA_TYPE_ARRAY || unionKinds.includes(SCHEMA_TYPE_ARRAY);
  const properties = new Map<string, { path: string; inputs: SchemaInput[] }>();
  const collected: ItemInputs = { items: [], tuples: new Map(), tails: [] };
  const { items: itemInputs, tuples, tails: tailInputs } = collected;
  const places = readPlaces();
  const holders = node.declarations.some(({ branch }) => branch)
    ? new Map(node.declarations.map((each) => [each.fragmentId, each]))
    : NO_HOLDERS;
  const childGates = bindProperties
    ? indexChildGates(context, holders, node.declarations)
    : undefined;
  const fieldControls = node.declarations.flatMap((owner) =>
    mapArray(
      readSchemaObject(owner.schema).controls?.fields ?? [],
      (
        entry: { targets: string[] },
        index: number,
      ) => ({ entry, gate: readEntryGate(owner, index, childGates) }),
    ),
  );
  for (const declaration of orderGivers(context, holders, node.declarations)) {
    const schema = readSchemaObject(declaration.schema);
    const base: Omit<InheritedFacts, 'gates'> = {
      context: declaration.context,
      fragment: context.fragments[declaration.fragmentId],
      role: DECLARATION_ROLE_DECLARATION,
      layoutPlace: places?.get(declaration.id),
      isMovable: declaration.isMovable,
    };

    if (
      bindProperties &&
      schema.properties &&
      typeof schema.properties === 'object'
    ) {
      const gates = listChildGates(
        context,
        holders,
        declaration,
        SCHEMA_TYPE_OBJECT,
      );
      if (gates) {
        context.metChildren.add(nameChildren(declaration, SCHEMA_TYPE_OBJECT));
        collectPropertyInputs(
          context,
          node.path,
          declaration,
          schema.properties,
          { ...base, gates },
          fieldControls,
          properties,
        );
      }
    }
    if (bindItems) {
      const gates = listChildGates(
        context,
        holders,
        declaration,
        SCHEMA_TYPE_ARRAY,
      );
      if (gates) {
        context.metChildren.add(nameChildren(declaration, SCHEMA_TYPE_ARRAY));
        collectItemInputs(
          context,
          declaration,
          schema,
          // A position takes the rest items of every declaration after the tuples, so it needs the places in any list.
          { ...base, gates, layoutPlace: places ? base.layoutPlace : declaration.id },
          collected,
        );
      }
    }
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
    appendChildEntries(context, node, name, path, inputs, children);
  }
  if (childGates) node.childGates = childGates;
  if (places) arrangeProperties(node, properties);
  bindArrayItems(context, node, itemInputs, tuples, build);
  if (bindProperties) populateVirtualNodes(context, node, places);
};
