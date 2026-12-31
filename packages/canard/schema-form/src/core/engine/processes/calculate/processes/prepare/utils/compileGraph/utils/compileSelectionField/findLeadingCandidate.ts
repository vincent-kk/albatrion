import { SCHEMA_TYPE_NULL } from '@/schema-form/constants/jsonSchemaTypes';
import { DECLARATION_ROLE_DECLARATION } from '@/schema-form/core/engine/foundations/constants/declaration';

import type { ContributionInput, EdgeInput, Kind } from '../../../../../../structures/contract/types/graphInput';
import type { AppliedContributions } from '../../../../../../structures/graph/types/selection';
import { readOfferedKinds } from '../readOfferedKinds';

/**
 * Find the candidate that stands for an address under the current conditions.
 * @param candidates - The edges of the address, one for each kind of node.
 * @param selected - The contributions that apply.
 * @param typing - Those of them that can give the field a type.
 * @returns The first candidate with a declaration that applies, undefined where none does. Null has no input, so a candidate of null
 *   alone comes last. While no type applies, or null alone, the declarations that apply have the kinds of their own pieces and none of
 *   a neighbour that does not apply: only the candidates count that one of them gives its kinds (`ShapeInput.givers`).
 */
export function findLeadingCandidate(
  candidates: readonly EdgeInput[],
  selected: AppliedContributions['contributions'],
  typing: readonly ContributionInput[],
): EdgeInput | undefined {
  if (candidates.length === 1)
    return candidates.find((candidate) =>
      selected.some(
        ({ edge, input }) =>
          edge === candidate && input.role === DECLARATION_ROLE_DECLARATION,
      ),
    );
  const declared = selected.filter(({ input }) => input.role === DECLARATION_ROLE_DECLARATION);
  const applied = candidates.filter((candidate) => declared.some(({ edge }) => edge === candidate));
  if (applied.length < 2) return applied[0];
  const isTyped = typing.some((input) => hasInput(input.kinds?.names ?? readOfferedKinds(input)));
  const own = isTyped
    ? applied
    : applied.filter(({ shape }) => selected.some(({ input }) => shape.givers?.includes(input.id)));
  return own.find(({ shape }) => hasInput(shape.kinds)) ?? own[0] ?? applied[0];
}

/** Tell whether kinds hold another one than null. */
const hasInput = (kinds: readonly Kind[] | undefined): boolean =>
  kinds?.some((kind) => kind !== SCHEMA_TYPE_NULL) === true;
