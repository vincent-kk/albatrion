import {
  SCHEMA_TYPE_ARRAY,
  SCHEMA_TYPE_NULL,
  SCHEMA_TYPE_OBJECT,
} from '@/schema-form/constants/jsonSchemaTypes';

import type { PropertyDeclaration } from '../../../../../../structures/blueprint';
import type { AnalysisContext } from '../../../../types/analysis';
import { givesContainer } from '../givesContainer';
import type { KindReader } from './createKindReader';
import { type VariantGroup, groupVariantTypes } from './groupVariantTypes';

const CONTAINER_TYPES = [SCHEMA_TYPE_OBJECT, SCHEMA_TYPE_ARRAY] as const;

/**
 * Keep a node for an object and one for a list where a declaration without a condition gives one of them and a conditional one gives the
 * other. While both apply the value chooses the node, or a type hides one of the two and its children keep their values, so neither may
 * be missing.
 * @param context - Declaration owners and diagnostic collector
 * @param fixed - The contributions that always apply
 * @param declarations - Every contribution to the slot
 * @param readEvidence - Reads the kind reader of the slot, which is made when it is asked for
 * @returns One group for each kind; undefined where the contributions that always apply give no container or both, or nothing gives the
 *   other one
 */
export const keepBothLayouts = (
  context: AnalysisContext,
  fixed: readonly PropertyDeclaration[],
  declarations: readonly PropertyDeclaration[],
  readEvidence: () => KindReader,
): VariantGroup[] | undefined => {
  if (fixed.length === 0 || fixed.length === declarations.length)
    return undefined;
  const [own, other] = CONTAINER_TYPES.map((type) => ({
    type,
    isFixed: fixed.some((each) => gives(each, type)),
  })).sort((one, two) => Number(two.isFixed) - Number(one.isFixed));
  if (
    !own.isFixed ||
    other.isFixed ||
    !declarations.some((each) => gives(each, other.type))
  )
    return undefined;
  const variants = groupVariantTypes(context, declarations, readEvidence());
  if (variants.length > 1) return variants;
  // One owner of pieces can give both. What tells no container belongs to each of them.
  return [own, other].map(({ type }) => {
    const allowed = declarations.find((each) => gives(each, type))!.ownTypes!;
    return {
      allowed,
      declarations: declarations.filter(
        ({ ownTypes }) =>
          !CONTAINER_TYPES.some((each) => ownTypes?.includes(each)) ||
          ownTypes!.some(
            (each) => each !== SCHEMA_TYPE_NULL && allowed.includes(each),
          ),
      ),
    };
  });
};

/** Tell whether a declaration gives the field a container of a kind. */
const gives = (
  declaration: PropertyDeclaration,
  type: (typeof CONTAINER_TYPES)[number],
): boolean =>
  declaration.ownTypes?.includes(type) === true && givesContainer(declaration);
