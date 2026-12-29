import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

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
  MutableFragment,
  SchemaInput,
} from '../../../../types/analysis';
import type {
  BlueprintGate,
  FragmentWay,
  PropertyDeclaration,
} from '../../../../../../structures/blueprint';
import { FRAGMENT_PROPERTY_WAYS } from '../../../constants/nodeProperties';
import { collectFieldActiveGates } from '../../gates/collectFieldActiveGates';
import type { SchemaTypeName } from '../../../../../../structures/blueprint';

/**
 * Register one authored contribution: its fragment in the analysis, and the declaration that refers to it.
 * @param context - Construction state owning IDs and fragment tables
 * @param input - Authored contribution and its inherited context
 * @param path - Data host of the slot
 * @param gates - The contribution's own and inherited gates
 * @param priority - Precedence of its single-valued settings within a reference chain
 * @param ownTypes - Kinds the contribution states or implies by itself
 * @returns Both records; their order and gate lists are frozen in development
 */
export const createDeclaration = (
  context: AnalysisContext,
  input: SchemaInput,
  path: string,
  gates: BlueprintGate[],
  priority: SchemaInput['referencePriority'],
  ownTypes: readonly SchemaTypeName[] | undefined,
): { declaration: PropertyDeclaration; fragment: MutableFragment } => {
  const declarationId = context.declarationId;
  const isDeclaration = input.role === DECLARATION_ROLE_DECLARATION;
  const ways: readonly FragmentWay[] = input.fragment
    ? [
        {
          holderId: input.fragment.id,
          // A target takes the rank of its reference, and a piece or a field lies deeper.
          ...(input.fragment.order.length === input.order.length && {
            isTarget: true as const,
          }),
        },
      ]
    : EMPTY_ARRAY;
  const fragment: MutableFragment = {
    id: context.fragments.length,
    hostPath: path,
    schemaPath: input.schemaPath,
    schema: input.schema,
    order: input.order.slice(),
    gates,
    declares: isDeclaration ? [declarationId] : [],
    overlays: isDeclaration ? [] : [declarationId],
    children: [],
    ways,
  };
  Object.defineProperty(fragment, FRAGMENT_PROPERTY_WAYS, {
    enumerable: false,
  });
  context.fragments.push(fragment);
  if (input.fragment && !context.isPublished)
    input.fragment.children.push(fragment.id);
  const childActiveGates = collectFieldActiveGates({
    schema: input.schema,
    schemaPath: input.schemaPath,
    gates,
  });
  const declaration: PropertyDeclaration = {
    id: context.declarationId++,
    name: readFormattedPointerSegment(path, -1) ?? EMPTY_STRING,
    path,
    schemaPath: input.schemaPath,
    schema: input.schema,
    fragmentId: fragment.id,
    role: input.role,
    scope: input.isFragment ? DECLARATION_SCOPE_FRAGMENT : DECLARATION_SCOPE_NODE,
    isValidationOnly: false,
    ...(input.isAdmissionOnly && { isAdmissionOnly: true }),
    ...(input.isUnstatedTag && { isUnstatedTag: true }),
    context: input.context,
    gates: fragment.gates.slice(),
    ...(childActiveGates === undefined ? {} : { childActiveGates }),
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
  if (process.env.NODE_ENV !== 'production') {
    Object.freeze(fragment.order);
    Object.freeze(fragment.gates);
    Object.freeze(declaration.order);
    Object.freeze(declaration.gates);
  }
  return { declaration, fragment };
};
