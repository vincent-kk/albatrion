import type { CheckpointRow } from '../CheckpointRow';

/** Lookup of the occurrence geometry in one candidate version. */
interface PublicationGeometry {
  readonly row: (address: number) => CheckpointRow | undefined;
  readonly slot: (key: string) => number | undefined;
}

/**
 * Lift edited candidate addresses to their direct child coordinates under each ancestor.
 * @param addresses - Candidate rows whose earlier publication can no longer be used unchanged
 * @param versions - Selected and currently reached candidate coordinates
 * @returns Exact child ordinals to revisit, including dormant and withdrawn occurrences.
 */
export function indexChangedPublicationChildren(
  addresses: ReadonlySet<number>,
  versions: readonly PublicationGeometry[],
): ReadonlyMap<string, ReadonlySet<number>> {
  const children = new Map<string, Set<number>>();
  for (const { row, slot } of versions) {
    const covered = new Set<number>();
    for (const sequence of addresses) {
      let address: number | undefined = sequence;
      while (address !== undefined && !covered.has(address)) {
        covered.add(address);
        const occurrence = row(address);
        const parent = occurrence?.address.parentSlot;
        if (parent === undefined || !occurrence) break;
        if (occurrence.ordinal >= 0) {
          let reached = children.get(parent);
          if (!reached) children.set(parent, (reached = new Set()));
          reached.add(occurrence.ordinal);
        }
        address = slot(parent);
      }
    }
  }
  return children;
}
