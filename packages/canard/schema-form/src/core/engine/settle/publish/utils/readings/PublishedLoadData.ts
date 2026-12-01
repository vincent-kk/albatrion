import { joinPointer } from '@/schema-form/helpers/jsonPointer';

import type { FieldPath } from '../../../types/address';
import type { ModelValue } from '../../../types/modelData';
import type { OriginalLayout } from '../../../types/originalLayout';
import type { PublishedReadings } from '../../../types/solvedState';
import { readLoadOrigin } from '../../../utils/readings/readLoadOrigin';

/** The immutable load and positional alignment available to retired record reads. */
export class PublishedLoadData {
  /** Previous typed addresses, needed only when a record actually retires. */
  private __paths__?: Map<string, FieldPath>;

  /**
   * Capture the data behind the public reads of one settlement endpoint.
   * @param data - Latest whole load at that endpoint.
   * @param layout - Alignment of the endpoint's array positions.
   * @param previous - Readings of the preceding commit for nodes suspended by diagnostics.
   * @param diagnostic - Previous public diagnostic readings, if any.
   */
  constructor(
    readonly data: ModelValue,
    readonly layout: OriginalLayout | undefined,
    private readonly __previous__?: PublishedReadings,
    private readonly __diagnostic__?: PublishedReadings,
  ) {}

  /**
   * Read the original at a departing node's preceding place.
   * @param pointer - Canonical public address before retirement.
   * @param tokens - Decoded public address for a node without a typed reading.
   * @returns Original at that place, including absence.
   */
  read(pointer: string, tokens: readonly string[]): ModelValue {
    if (!this.__paths__ && this.__previous__) {
      const paths = new Map<string, FieldPath>();
      for (const reading of this.__previous__.fields.values())
        paths.set(joinPointer(reading.path.map(String)), reading.path);
      for (const reading of this.__diagnostic__?.fields.values() ?? [])
        paths.set(joinPointer(reading.path.map(String)), reading.path);
      this.__paths__ = paths;
    }
    const path = this.__paths__?.get(pointer);
    return readLoadOrigin(this.data, this.layout, path ?? tokens, !path).value;
  }
}
