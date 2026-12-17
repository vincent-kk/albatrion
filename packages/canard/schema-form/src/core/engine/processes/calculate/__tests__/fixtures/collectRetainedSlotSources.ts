import type { FieldNodeRecord } from '../../../../structures/record';

/**
 * Report the unavailable kind of each published inactive entry.
 * @param root - A node with public inactive readings.
 * @returns Retained readings. Reading the storage-owner kind requires an unavailable observation.
 */
export function collectRetainedSlotSources<Self extends FieldNodeRecord<Self>>(
  root: Self,
): { path: string; kind: string; source: unknown }[] {
  return (root.rootNode.__inactiveValues__ ?? []).map(({ path, value }) => ({
    path,
    source: value,
    get kind(): string {
      throw new Error('Settlement observation unavailable: inactive storage owner kind');
    },
  }));
}
