import { createBlueprintGate } from '../../../../../../structures/blueprint';
import { readFormattedPointerSegment } from '@/schema-form/helpers/jsonPointer';
import { EMPTY_STRING } from '@/schema-form/constants/textDelimiters';
import {
  EVIDENCE_KEY_IS_DECLARED_IN_FRAGMENT,
  EVIDENCE_KEY_IS_SHAPE_PART,
  EVIDENCE_KEY_OWN_TYPES,
} from '@/schema-form/core/engine/foundations/constants/declarationEvidence';
import {
  DECLARATION_ROLE_DECLARATION,
  DECLARATION_SCOPE_FRAGMENT,
  DECLARATION_SCOPE_NODE,
} from '@/schema-form/core/engine/foundations/constants/declaration';

import { REFERENCE_SETTING_PRIORITY } from '../../../../../../foundations/utils/selection/referenceSettingPriority';
import type {
  AnalysisContext,
  SchemaInput,
} from '../../../../types/analysis';
import type { Slot, SlotEntry } from '../../../types/slot';
import { FRAGMENT_PROPERTY_WAYS } from '../../../constants/nodeProperties';
import type { SchemaTypeName } from '../../../../../../structures/blueprint';

/**
 * Register a declaration of an address: its fragment in the analysis, and the declaration that refers to it. Their conditions and
 * what follows from the ways are written once all ways are known (`sealSlot`).
 * @param context - Construction state owning IDs and fragment tables.
 * @param slot - The declarations of the address; gains this one.
 * @param input - Authored contribution and its inherited context.
 * @param priority - Precedence of its single-valued settings within a reference chain.
 * @param ownTypes - Kinds the contribution states or implies by itself.
 * @param isGated - Whether a condition stands on the way that brings it now.
 * @returns The declaration without a way.
 */
export const createDeclaration = (
  context: AnalysisContext,
  { path, pending }: Slot,
  input: SchemaInput,
  priority: SchemaInput['referencePriority'],
  ownTypes: readonly SchemaTypeName[] | undefined,
  isGated: boolean,
): SlotEntry => {
  const declarationId = context.declarationId++;
  const isDeclaration = input.role === DECLARATION_ROLE_DECLARATION;
  const { schema, schemaPath } = input;
  const fragment: SlotEntry['fragment'] = {
    id: context.fragments.length,
    hostPath: path,
    schemaPath,
    schema,
    order: input.order.slice(),
    gates: [],
    declares: isDeclaration ? [declarationId] : [],
    overlays: isDeclaration ? [] : [declarationId],
    children: [],
    ways: [],
  };
  Object.defineProperty(fragment, FRAGMENT_PROPERTY_WAYS, {
    enumerable: false,
  });
  context.fragments.push(fragment);
  const declaration: SlotEntry['declaration'] = {
    id: declarationId,
    name: readFormattedPointerSegment(path, -1) ?? EMPTY_STRING,
    path,
    schemaPath,
    schema,
    fragmentId: fragment.id,
    role: input.role,
    scope: input.isFragment ? DECLARATION_SCOPE_FRAGMENT : DECLARATION_SCOPE_NODE,
    isValidationOnly: false,
    ...(input.isAdmissionOnly && { isAdmissionOnly: true }),
    ...(input.isUnstatedTag && { isUnstatedTag: true }),
    context: input.context,
    gates: [],
    order: fragment.order.slice(),
    ...(priority && { [REFERENCE_SETTING_PRIORITY]: priority }),
  };
  if (ownTypes !== undefined)
    // `dropExcludedKinds` can take them again before the declaration is published.
    Object.defineProperty(declaration, EVIDENCE_KEY_OWN_TYPES, {
      value: Object.freeze(ownTypes),
      configurable: true,
    });
  if (input.isDeclaredInFragment)
    Object.defineProperty(declaration, EVIDENCE_KEY_IS_DECLARED_IN_FRAGMENT, { value: true });
  if (input.isShapePart)
    Object.defineProperty(declaration, EVIDENCE_KEY_IS_SHAPE_PART, { value: true });
  const condition = Object.freeze({ id: -1, lists: [] });
  const entry: SlotEntry = {
    declaration,
    fragment,
    pending: createBlueprintGate({ kind: 'ways', schemaPath, condition }),
    isGated,
    ways: [],
    pieces: [],
  };
  pending.set(entry.pending, entry);
  return entry;
};
