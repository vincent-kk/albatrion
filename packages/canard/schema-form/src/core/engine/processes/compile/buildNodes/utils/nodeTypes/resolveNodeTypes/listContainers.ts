import {
  SCHEMA_TYPE_ARRAY,
  SCHEMA_TYPE_OBJECT,
} from '@/schema-form/constants/jsonSchemaTypes';

import type {
  ContainerKind,
  PropertyDeclaration,
} from '../../../../../../structures/blueprint';
import type { AnalysisContext } from '../../../../types/analysis';
import { listChildGates } from '../../children/populateNodeChildren/listChildGates';
import { statesType } from '../../declarations/recordAlternatives/statesType';
import { givesContainer } from '../givesContainer';
import { inferStructureTypes } from '../inferStructureTypes';
import { canShow } from './canShow';
import { closesContainer } from './listContainers/closesContainer';
import { listExcluding } from './listExcluding';

/** Annotates the map; an argument-less `new Map()` would be `Map<any, any>`. */
type Holders = Map<number, PropertyDeclaration>;

/** A container that a slot has a node for. */
export interface SlotContainer {
  /** Whether the node holds names or rows. */
  readonly type: ContainerKind;
  /** The declarations that write its children or give it as a type. */
  readonly givers: readonly PropertyDeclaration[];
}

/**
 * List the containers of a slot: the object and the list, each where a declaration writes its children or gives it as a type and the slot
 * can show it at some time. Conditions and the types of the moment choose among the nodes and never decide whether one exists: a type
 * that hides what is written leaves again, and what a load brought for the children is theirs meanwhile.
 * @param context - Keeps what each open alternative was found to ask.
 * @param declarations - Every contribution to the slot.
 * @returns The object before the list.
 */
export function listContainers(
  context: AnalysisContext,
  declarations: readonly PropertyDeclaration[],
): readonly SlotContainer[] {
  const objects: PropertyDeclaration[] = [];
  const lists: PropertyDeclaration[] = [];
  let holders: Holders | undefined;
  for (const each of declarations) {
    const { schema, ownTypes } = each;
    // What a declaration has from its branches alone, these give themselves.
    const isGiver =
      givesContainer(each) &&
      (statesType(each) || inferStructureTypes(schema) !== undefined);
    const gives = (type: ContainerKind, isWritten: boolean): boolean => {
      if (isGiver && ownTypes?.includes(type)) return true;
      if (!isWritten) return false;
      holders ??= new Map(declarations.map((one) => [one.fragmentId, one]));
      return listChildGates(context, holders, each, type) !== undefined;
    };
    const { properties, items, prefixItems } =
      typeof schema === 'object' ? schema : {};
    if (gives(SCHEMA_TYPE_OBJECT, properties !== undefined)) objects.push(each);
    if (gives(SCHEMA_TYPE_ARRAY, (items ?? prefixItems) !== undefined))
      lists.push(each);
  }
  const found: SlotContainer[] = [
    { type: SCHEMA_TYPE_OBJECT, givers: objects },
    { type: SCHEMA_TYPE_ARRAY, givers: lists },
  ];
  return found.filter(
    ({ type, givers }) =>
      givers.length > 0 &&
      canShow(declarations, [
        ...listExcluding(declarations, type),
        ...declarations.filter(({ alternatives }) => closesContainer(alternatives, type)),
      ]),
  );
}
