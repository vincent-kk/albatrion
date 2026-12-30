import { isPlainObject } from '@winglet/common-utils/filter';

import type { Dictionary } from '@aileron/declare';

import { appendSegment } from '@/schema-form/helpers/jsonPointer';
import { NODE_TYPE_VIRTUAL } from '@/schema-form/constants/fieldNodeTypes';
import {
  DECLARATION_ROLE_DECLARATION,
} from '@/schema-form/core/engine/foundations/constants/declaration';
import { SCHEMA_GROUP } from '@/schema-form/core/engine/foundations/constants/schemaGroup';

import { FormErrorCode } from '../../../../../../../errors';
import type {
  AnalysisContext,
  MutableNode,
  SchemaInput,
} from '../../../types/analysis';
import { readSchemaObject } from '../../../utils/analyze/readSchemaObject';
import { descendGateHosts } from '../../../utils/children/descendGateHosts';
import { throwBlueprintError } from '../../../utils/diagnostics/throwBlueprintError';
import type { Slot } from '../../types/slot';
import { collectDeclarations } from '../declarations/collectDeclarations';
import { createSlot } from '../declarations/createSlot';
import { sealSlot } from '../declarations/sealSlot';
import { compareNumberLists } from '../../../../../foundations/utils/compute/compareNumberLists';
import { sameList } from '../../../../../foundations/utils/compute/sameList';
import { readVirtualFields } from './populateVirtualNodes/readVirtualFields';
import { appendVirtualNode } from './populateVirtualNodes/appendVirtualNode';

/** Declarations of one virtual group name across the host's declarations. */
type VirtualGroup = {
  /** Member names shared by every declaration of the group. */
  fields: readonly string[];
  /** Group declarations in authored order. */
  readonly slot: Slot;
  /** Where the first declaration in layout order gives the group: the place of the declaration, then the group's own. */
  place: readonly number[];
};

/**
 * Bind virtual tuples to real sibling templates without rewriting schema keywords.
 * Virtual bindings own their containers; authored fields remain borrowed inputs, so only
 * the owned containers are frozen in development.
 * @param context - Construction state owning virtual nodes and declarations
 * @param host - Completed real-property host whose virtual groups are being bound
 * @param places - The order in which the host's declarations lay out fields, when it is not their own
 * @returns Nothing; appends stable virtual child edges to the host
 */
export const populateVirtualNodes = (
  context: AnalysisContext,
  host: MutableNode,
  places?: ReadonlyMap<number, number>,
): void => {
  const groups = new Map<string, VirtualGroup>();
  for (const declaration of host.declarations) {
    const options = readSchemaObject(declaration.schema).options;
    const virtual = isPlainObject(options) ? options.virtual : undefined;
    if (virtual === undefined) continue;
    for (const [index, [name, value]] of Object.entries(virtual).entries()) {
      // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- Virtual entries are authored values read before shape validation; callables and primitives reach the fields check, so a guard would narrow what is accepted.
      const schema = readSchemaObject(value as Dictionary<unknown>);
      const schemaPath = appendSegment(
        appendSegment(
          appendSegment(declaration.schemaPath, SCHEMA_GROUP.options),
          NODE_TYPE_VIRTUAL,
        ),
        name,
      );
      const fields = readVirtualFields(context, host, name, schema, schemaPath);
      const group = groups.get(name);
      if (group && !sameList(group.fields, fields))
        throwBlueprintError(
          FormErrorCode.VirtualFieldsMismatch,
          schemaPath,
          { name, fields, previous: group.fields },
          context.options,
        );
      const input: SchemaInput = {
        schema,
        schemaPath,
        context: declaration.context,
        gates: descendGateHosts(declaration.gates, NODE_TYPE_VIRTUAL),
        order: [
          ...declaration.order,
          0,
          host.childEntries.length + groups.size,
        ],
        role: DECLARATION_ROLE_DECLARATION,
        fragment: context.fragments[declaration.fragmentId],
        ...(declaration.isMovable && { isMovable: true }),
      };
      const place = [places?.get(declaration.id) ?? 0, index];
      const owner: VirtualGroup = group ?? {
        fields:
          process.env.NODE_ENV !== 'production'
            ? Object.freeze([...fields])
            : [...fields],
        slot: createSlot(appendSegment(host.path, name)),
        place,
      };
      if (compareNumberLists(place, owner.place) < 0) owner.place = place;
      collectDeclarations(context, owner.slot, input);
      if (!group) groups.set(name, owner);
    }
  }
  const arranged = [...groups];
  if (places)
    arranged.sort(([, left], [, right]) =>
      compareNumberLists(left.place, right.place),
    );
  for (const [name, { fields, slot }] of arranged) {
    const declarations = sealSlot(context, slot);
    if (process.env.NODE_ENV !== 'production')
      for (const declaration of declarations) Object.freeze(declaration);
    appendVirtualNode(context, host, name, fields, declarations);
  }
};
