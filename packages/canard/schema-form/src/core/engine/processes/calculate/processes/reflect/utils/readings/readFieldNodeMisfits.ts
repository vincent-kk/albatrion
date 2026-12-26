import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import type { FieldNodeRecord } from '../../../../../../structures/record';

/** Read current or final committed misfit paths, reusing the shared frozen array for empty reads. */
export const readFieldNodeMisfits = <Self extends FieldNodeRecord<Self>>(
  node: Self,
): readonly string[] =>
  node.isDetached
    ? (node.__detachedReads__?.misfits ?? EMPTY_ARRAY)
    : (node.runtime.misfitsMemo?.get(node.path)?.paths ?? EMPTY_ARRAY);
