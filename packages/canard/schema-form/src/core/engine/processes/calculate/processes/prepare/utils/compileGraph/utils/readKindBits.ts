import { KIND_BITS, K_NULL } from '../../../../../structures/contract/utils/kinds/kindBits';
import type { FieldKindBits } from '../../../types/fieldKinds';
import type { Kind } from '../../../../../structures/contract/types/graphInput';
import {
  REFUSAL_NO_TYPE,
} from '../../../constants/compileRefusal';

/**
 * Read the accepted kinds of one place and the bits of its node type.
 * @param kinds - The solved kinds, which name one container at most and no other kind beside it but null (`listNodeKinds`).
 * @returns The kind bits, or the short name of the refusal where there is no kind at all.
 */
export function readKindBits(kinds: readonly Kind[]): FieldKindBits | string {
  let mask = 0;
  for (const kind of kinds) mask |= KIND_BITS[kind];
  const rest = mask & ~K_NULL || mask;
  return rest === 0 ? REFUSAL_NO_TYPE : { mask, rest };
}
