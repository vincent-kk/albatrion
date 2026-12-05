import { isDescendantPath } from '@/schema-form/helpers/jsonPointer';

import type { FieldNodeRecord, Publication } from '../../../../record';
import { FieldNodeWriteKind } from '../../../../types/value';
import type { AutomaticWriteKind } from '../../../types/operation';

/**
 * Give the `automatic` source to every changed record at or beneath an address a default or handler wrote.
 * @param context - Delivery workspace whose changed sources and source kinds this member fills
 * @param automaticWrites - Pointers the operation's reactions wrote in the committed solution, with the writing reaction
 */
export function markAutomaticSources<Self extends FieldNodeRecord<Self>>(
  context: Publication<Self>,
  automaticWrites: ReadonlyMap<string, AutomaticWriteKind>,
): void {
  for (const path of context.changedSource)
    for (const written of automaticWrites.keys())
      if (path === written || isDescendantPath(path, written)) {
        context.sourceKinds.set(path, FieldNodeWriteKind.Automatic);
        break;
      }
}
