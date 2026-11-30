import { captureFieldNodeChange } from '../../../../record';
import type { FieldNodeRecord } from '../../../../record';
import type { Publication } from '../../../../record';
import { captureDetachedFieldNodeReads } from './captureDetachedFieldNodeReads';

/**
 * Preserve an old occurrence's reads, clear its moved misfit and detach it.
 * @param departing - Owned occurrence visited during final record disposal
 * @param context - Settlement holding previous projections and original schemas
 * @returns Nothing; the occurrence is detached and its last committed reads remain available
 */
export const retirePublishedChild = <Self extends FieldNodeRecord<Self>>(
  departing: Self,
  context: Publication<Self>,
): void => {
  if (departing.__detachedReads__ === undefined)
    captureDetachedFieldNodeReads(departing, {
      outputValue: context.previousOutputValue,
      context: context.previousContext,
      schema: departing.__schema__.schema,
    });
  departing.runtime.misfitPaths.delete(departing.path);
  departing.isDetached = true;
  departing.isActive = captureFieldNodeChange(departing, 'isActive', false);
};
