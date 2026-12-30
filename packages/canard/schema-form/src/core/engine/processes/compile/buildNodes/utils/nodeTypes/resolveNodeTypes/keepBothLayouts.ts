import {
  SCHEMA_TYPE_ARRAY,
  SCHEMA_TYPE_NULL,
  SCHEMA_TYPE_OBJECT,
} from '@/schema-form/constants/jsonSchemaTypes';

import type { PropertyDeclaration } from '../../../../../../structures/blueprint';
import type { AnalysisContext } from '../../../../types/analysis';
import { statesType } from '../../declarations/recordAlternatives/statesType';
import { givesContainer } from '../givesContainer';
import type { KindReader } from './createKindReader';
import { type VariantGroup, groupVariantTypes } from './groupVariantTypes';

const CONTAINER_TYPES = [SCHEMA_TYPE_OBJECT, SCHEMA_TYPE_ARRAY] as const;

/**
 * Keep a node for an object and one for a list where a declaration without a condition gives one of them and another declaration gives the
 * other. While both apply the value chooses the node, or a type under a condition hides one of the two and its children keep their
 * values, so neither may be missing.
 * @param context - Declaration owners and diagnostic collector
 * @param fixed - The contributions that always apply
 * @param declarations - Every contribution to the slot
 * @param readEvidence - Reads the kind reader of the slot, which is made when it is asked for
 * @returns One group for each kind; undefined where the contributions that always apply give no container, one declaration gives both or
 *   a type that always applies leaves one of the two or none, or where nothing gives the other one
 */
export const keepBothLayouts = (
  context: AnalysisContext,
  fixed: readonly PropertyDeclaration[],
  declarations: readonly PropertyDeclaration[],
  readEvidence: () => KindReader,
): VariantGroup[] | undefined => {
  // One declaration that gives both has one node, and most fields have one declaration.
  if (fixed.length === 0 || declarations.length < 2) return undefined;
  // A number stays one, whatever is declared below it, and one node of the field is enough.
  if (fixed.some((each) => statesType(each) && takesNone(each)))
    return undefined;
  const [own, other] = CONTAINER_TYPES.map((type) => ({
    type,
    isFixed: fixed.some((each) => gives(each, type)),
  })).sort((one, two) => Number(two.isFixed) - Number(one.isFixed));
  if (
    !own.isFixed ||
    !declarations.some((each) => gives(each, other.type)) ||
    (other.isFixed && hasOneNode(fixed))
  )
    return undefined;
  // Declarations that always apply and give one container each would contradict each other in groups by their types.
  const variants = other.isFixed
    ? []
    : groupVariantTypes(context, declarations, readEvidence());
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

/** Tell whether a type that always applies leaves one container, or a single declaration gives both, whose node is a list. */
const hasOneNode = (fixed: readonly PropertyDeclaration[]): boolean => {
  const [names, rows] = CONTAINER_TYPES.map((type) =>
    fixed.filter((each) => gives(each, type)),
  );
  return (
    fixed.some((each) => statesType(each) && !takesBoth(each)) ||
    !names.some((each) => rows.some((other) => other !== each))
  );
};

/** Tell whether the types of a declaration take no container, so that nothing below the field ever shows. */
const takesNone = ({ ownTypes }: PropertyDeclaration): boolean =>
  !CONTAINER_TYPES.some((type) => ownTypes?.includes(type));

/** Tell whether the types of a declaration take both containers. */
const takesBoth = ({ ownTypes }: PropertyDeclaration): boolean =>
  CONTAINER_TYPES.every((type) => ownTypes?.includes(type));

/** Tell whether a declaration gives the field a container of a kind. */
const gives = (
  declaration: PropertyDeclaration,
  type: (typeof CONTAINER_TYPES)[number],
): boolean =>
  declaration.ownTypes?.includes(type) === true && givesContainer(declaration);
