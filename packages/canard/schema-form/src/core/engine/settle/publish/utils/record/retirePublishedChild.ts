import { captureFieldNodeChange } from '../../../../record';
import type { FieldNodeRecord } from '../../../../record';
import type { Publication } from '../../../../record';
import { getLoadValue } from '../readings/getLoadValue';
import { readLoadSegments } from '../readings/readLoadSegments';
import { captureDetachedFieldNodeReads } from './captureDetachedFieldNodeReads';

/**
 * Preserve an old occurrence's reads, clear its moved misfit and detach it.
 * @param departing - Owned occurrence visited during final record disposal, still at its preceding path
 * @param context - Settlement holding previous projections and original schemas
 * @param previousSnapshot - Aligned load snapshot of the preceding commit, before array edits moved it
 * @returns Nothing; the occurrence is detached and its last committed reads remain available
 */
export const retirePublishedChild = <Self extends FieldNodeRecord<Self>>(
  departing: Self,
  context: Publication<Self>,
  previousSnapshot: unknown,
): void => {
  if (departing.__detachedReads__ === undefined)
    captureDetachedFieldNodeReads(
      departing,
      {
        outputValue: context.previousOutputValue,
        context: context.previousContext,
        schema: departing.__schema__.schema,
      },
      {
        value: getLoadValue(
          previousSnapshot,
          departing.path,
          readLoadSegments(departing),
        ),
      },
    );
  departing.runtime.misfitPaths.delete(departing.path);
  departing.isDetached = true;
  departing.isActive = captureFieldNodeChange(departing, 'isActive', false);
};
