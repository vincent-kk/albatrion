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
  // Probe 5b: a path is at or beneath a written address exactly when the path or one of its segment-boundary prefixes
  // is a written address, so each changed path looks up its own ancestors (depth steps) instead of scanning every write.
  for (const path of context.changedSource)
    for (let prefix = path; ; prefix = prefix.slice(0, prefix.lastIndexOf('/'))) {
      if (automaticWrites.has(prefix)) {
        context.sourceKinds.set(path, FieldNodeWriteKind.Automatic);
        break;
      }
      if (prefix.lastIndexOf('/') < 0) break;
    }
}
