import type { InstanceId } from '../../../types/address';
import type { FieldReading } from '../../../types/solvedState';
import type { CheckpointVersion } from '../projection/candidate/rows/CheckpointRows';
import type { CheckpointSlotBindings } from './CheckpointSlotBindings';

/** Published lookup over the occurrence directory of a completed view. */
export class CheckpointReadings extends Map<InstanceId, FieldReading> {
  private readonly __coordinates__: Omit<CheckpointVersion, 'rows'>;

  /**
   * Pin the view to its selected checkpoint version.
   * @param coordinates - Completed candidate and reading addresses
   * @param __bindings__ - Pinned occurrence rows and their source bindings
   */
  constructor(
    coordinates: Omit<CheckpointVersion, 'rows'>,
    private readonly __bindings__: CheckpointSlotBindings,
  ) {
    super();
    this.__bindings__.finishReadings();
    this.__coordinates__ = coordinates;
  }

  /** The sealed occurrences consumed by this view's keyed and ordered reads. */
  get checkpoint(): CheckpointVersion {
    return { ...this.__coordinates__, rows: this.__bindings__.selectedRows };
  }

  /** Count selected lifetimes without opening any rows. */
  get size(): number {
    return this.__coordinates__.liveCount;
  }

  /**
   * Read the selected row of a live lifetime.
   * @param instance - A lifetime allocated by Solve
   * @returns Its selected reading or absence when inactive
   */
  get(instance: InstanceId): FieldReading | undefined {
    const address = this.__coordinates__.live.read(instance);
    return address === undefined ? undefined : this.__bindings__.readRow(address)?.reading;
  }

  /**
   * Test whether this version publishes a lifetime.
   * @param instance - A lifetime allocated by Solve
   * @returns Whether it is live in this version
   */
  has(instance: InstanceId): boolean {
    return this.__coordinates__.live.read(instance) !== undefined;
  }

  /** Visit live instances in projector order. */
  *keys(): MapIterator<InstanceId> {
    const { order, liveCount } = this.__coordinates__;
    for (let ordinal = 0; ordinal < liveCount; ordinal++) {
      const instance = order.read(ordinal);
      if (instance === undefined) throw new Error('Checkpoint order has an empty position');
      yield instance;
    }
  }

  /** Visit each live reading in projector order. */
  *values(): MapIterator<FieldReading> {
    for (const [, reading] of this.entries()) yield reading;
  }

  /** Visit each selected lifetime with its sole live reading. */
  *entries(): MapIterator<[InstanceId, FieldReading]> {
    for (const instance of this.keys()) {
      const reading = this.get(instance);
      if (reading === undefined) throw new Error('Checkpoint reading has no occurrence');
      yield [instance, reading];
    }
  }

  /**
   * Apply a callback to the view's selected readings in projector order.
   * @param callback - Consumer of the reading, its lifetime and the current view
   * @param receiver - Receiver supplied by the consumer
   */
  forEach(
    callback: (value: FieldReading, key: InstanceId, readings: Map<InstanceId, FieldReading>) => void,
    receiver?: unknown,
  ): void {
    for (const [instance, reading] of this.entries())
      callback.call(receiver, reading, instance, this);
  }

  /** Iterate in the same order as explicit entry enumeration. */
  [Symbol.iterator](): MapIterator<[InstanceId, FieldReading]> {
    return this.entries();
  }
}
