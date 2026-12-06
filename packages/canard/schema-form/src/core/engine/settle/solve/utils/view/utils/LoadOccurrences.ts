import type { InstanceId } from '../../../../types/address';
import type { FieldReading } from '../../../../types/solvedState';
import { readSlotStrategy } from '../../../../utils/sources/readSlotStrategy';
import type { DormantOccurrence } from '../../../types/solvedContributors';
import type { PreorderContributors } from '../../projection/candidate/rows/PreorderContributors';
import type { CheckpointReadings } from '../CheckpointReadings';

/** A live non-virtual occurrence at or after the load start: its position and its row in this version. */
type LiveOccurrence = {
  readonly position: number;
  readonly row: NonNullable<ReturnType<CheckpointReadings['readOccurrence']>>;
};

/** A dormant occurrence at or after the load start: its position and what its visit recorded. */
type DormantAt = { readonly position: number; readonly occurrence: DormantOccurrence };

/**
 * The occurrences of one Solve at or after its load start, read through the paths and dormant channels
 * (rules P1 to P3): nothing per live occurrence is stored, and each keyed read walks only that key's handles.
 * Live occurrences are the preferred handles of the paths channel whose row is not virtual.
 */
export class LoadOccurrences {
  /**
   * @param paths - Sealed path channel of this version: a handle per occurrence with a lifetime, preferred when live
   * @param dormant - Sealed dormant channel of this version: a handle per visit to a dormant non-virtual field
   * @param fields - This version's readings, which give a live lifetime its row
   * @param start - The load start: the least position the general run collects load types from
   */
  constructor(
    private readonly paths: PreorderContributors<InstanceId>,
    private readonly dormant: PreorderContributors<DormantOccurrence>,
    private readonly fields: CheckpointReadings,
    private readonly start: number,
  ) {}

  /**
   * Read the load type of a key: the last live occurrence's, else the first dormant one's.
   * @param key - A field pointer
   * @returns The general run's load type, or absence when no occurrence of the key is at or after the start
   */
  readType(key: string): FieldReading['types'] | undefined {
    const live = this.readLive(key).at(-1);
    if (live) return live.row.nativeTypes ?? live.row.reading?.types;
    return this.readDormant(key)[0]?.occurrence.types;
  }

  /**
   * Read the load strategy of a key: the ownership of the last occurrence that owns one and is live or is the key's
   * first occurrence at or after the start (the general run's rule).
   * @param key - A field pointer
   * @returns The owning strategy, or absence when no such occurrence owns one
   */
  readStrategy(key: string): FieldReading['strategy'] | undefined {
    const live = this.readLive(key);
    const first = this.readDormant(key)[0];
    let winner: { readonly position: number; readonly strategy: FieldReading['strategy'] } | undefined;
    for (const { position, row } of live) {
      const strategy = readSlotStrategy(row.source, row.reading?.strategy);
      if (strategy !== undefined) winner = { position, strategy };
    }
    const isFirst = first && (!live.length || first.position < live[0].position);
    if (isFirst && first.occurrence.strategy !== undefined && (!winner || first.position > winner.position))
      winner = { position: first.position, strategy: first.occurrence.strategy };
    return winner?.strategy;
  }

  /**
   * Enumerate keys by the first position of an occurrence at or after the start.
   * @returns Keys in the general run's insertion order
   */
  *keys(): IterableIterator<string> {
    const placed: [number, string][] = [];
    for (const [position, claim] of this.paths.readClaimRange(this.start, Infinity))
      if (claim.preferred && this.readRow(claim.value)) placed.push([position, claim.key]);
    for (const [position, claim] of this.dormant.readClaimRange(this.start, Infinity)) placed.push([position, claim.key]);
    placed.sort((left, right) => left[0] - right[0]);
    const seen = new Set<string>();
    for (const [, key] of placed) {
      if (seen.has(key)) continue;
      seen.add(key);
      yield key;
    }
  }

  /**
   * @param key - A field pointer
   * @returns Its live non-virtual occurrences at or after the start, in position order
   */
  private readLive(key: string): LiveOccurrence[] {
    const live: LiveOccurrence[] = [];
    for (const claim of this.paths.readClaims(key)) {
      if (!claim.preferred) continue;
      const position = this.paths.readPosition(claim);
      const row = position !== undefined && position >= this.start ? this.readRow(claim.value) : undefined;
      if (position !== undefined && row) live.push({ position, row });
    }
    return live;
  }

  /**
   * @param key - A field pointer
   * @returns Its dormant occurrences at or after the start, in position order
   */
  private readDormant(key: string): DormantAt[] {
    const dormant: DormantAt[] = [];
    for (const claim of this.dormant.readClaims(key)) {
      const position = this.dormant.readPosition(claim);
      if (position !== undefined && position >= this.start) dormant.push({ position, occurrence: claim.value });
    }
    return dormant;
  }

  /**
   * @param instance - A live lifetime
   * @returns Its row, unless the occurrence is virtual (rule P1 skips it by its template)
   */
  private readRow(instance: InstanceId) {
    const row = this.fields.readOccurrence(instance);
    return row && row.template.kind !== 'virtual' ? row : undefined;
  }
}
