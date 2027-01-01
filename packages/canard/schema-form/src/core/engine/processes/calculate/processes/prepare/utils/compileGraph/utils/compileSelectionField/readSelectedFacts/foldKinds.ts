import type { Kind } from '../../../../../../../structures/contract/types/graphInput';
import { KIND_BITS } from '../../../../../../../structures/contract/utils/kinds/kindBits';

/** Fold kinds into a bit set of the `K_*` constants. */
export const foldKinds = (kinds: readonly Kind[]): number =>
  kinds.reduce((mask, kind) => mask | KIND_BITS[kind], 0);
