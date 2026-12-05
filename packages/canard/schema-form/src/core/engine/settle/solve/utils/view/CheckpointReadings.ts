import type { InstanceId } from '../../../types/address';
import type { FieldReading, HandlerContext } from '../../../types/solvedState';
import { PageVersion } from '../checkpoint/PageVersion';
import type { CheckpointVersion } from '../projection/candidate/rows/CheckpointRows';
import { OccurrenceFlag } from '../projection/candidate/rows/CheckpointRow';
import type { CheckpointSlotBindings } from './CheckpointSlotBindings';
import type { BorrowedReadingRows } from './BorrowedReadingRows';
import { LocalReadingContext } from './LocalReadingContext';
import { createReadingContextHandler } from './createReadingContextHandler';

import type { createBorrowedObservations } from './utils/createBorrowedObservations';
import { readBorrowedPublishedField } from './utils/readBorrowedPublishedField';
import { readPublicationInterval } from './utils/readPublicationInterval';

/** Published lookup over the occurrence directory of a completed view. */
export class CheckpointReadings extends Map<InstanceId, FieldReading> {
  private readonly __coordinates__: Omit<CheckpointVersion, 'rows'>;
  /** Observed local reading payloads share one wrapper per version. */
  private readonly __observations__ = new PageVersion<FieldReading>().edit();
  /** Handler context is allocated only by a reading that actually asks for it. */
  private readonly __contexts__ = new PageVersion<HandlerContext>().edit();
  /** Rebind all compact contexts through the same publication anchor. */
  private readonly __contextHandler__: ProxyHandler<LocalReadingContext>;
  /** Bind the same lazy observation handler to every row of this version. */
  private readonly __handler__: ProxyHandler<FieldReading> = {
    get: (reading, property, receiver) =>
      property === 'context' ? this.__readContext__(reading, true) : Reflect.get(reading, property, receiver),
  };
  private readonly __nonlocalHandler__: ProxyHandler<FieldReading> = {
    get: (reading, property, receiver) =>
      property === 'context' ? this.__readContext__(reading, false) : Reflect.get(reading, property, receiver),
  };

  /**
   * Pin the view to its selected checkpoint version.
   * @param coordinates - Completed candidate and reading addresses
   * @param __bindings__ - Pinned occurrence rows and their source bindings
   * @param anchor - Root data shared by every local context in the view
   * @param __borrowedRows__ - Update borrowed payloads through the existing row editor
   * @param __borrowed__ - Rebind the unobserved nonlocal readings of this version
   */
  constructor(
    coordinates: Omit<CheckpointVersion, 'rows'>,
    private readonly __bindings__: CheckpointSlotBindings,
    private readonly __anchor__: Pick<HandlerContext, 'context' | 'rootValue' | 'rootJSONSchema'>,
    private readonly __borrowedRows__?: BorrowedReadingRows,
    private __borrowed__?: ReturnType<typeof createBorrowedObservations>,
  ) {
    super();
    this.__bindings__.finishReadings();
    this.__coordinates__ = coordinates;
    this.__contextHandler__ = createReadingContextHandler(__anchor__, (instance) => this.get(instance));
  }

  /** The sealed occurrences consumed by this view's keyed and ordered reads. */
  get checkpoint(): CheckpointVersion {
    return { ...this.__coordinates__, rows: this.__borrowedRows__?.seal() ?? this.__bindings__.selectedRows };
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
    return this.__readAt__(instance);
  }

  /**
   * Observe a lifetime with its rank already known during ordered iteration.
   * @param instance - Selected lifetime
   * @param knownRank - Position supplied by a sequential rope reader, if available
   * @returns The same memoized reading as a keyed observation.
   */
  private __readAt__(instance: InstanceId, knownRank?: number): FieldReading | undefined {
    const observed = this.__observations__.read(instance);
    if (observed) return observed;
    const address = this.__coordinates__.live.read(instance);
    const row = address === undefined ? undefined : this.__bindings__.readRow(address);
    if (!row?.reading) return undefined;
    let reading = row.reading;
    const local = (row.flags & OccurrenceFlag.LocalReading) !== 0;
    const pending = this.__borrowed__;
    if (pending && address !== undefined) {
      const ordinal = knownRank ?? this.__coordinates__.order.position(instance);
      const rebound = ordinal === undefined || !readPublicationInterval(pending.spans, ordinal)
        ? undefined : readBorrowedPublishedField(reading, pending, this, local, row);
      if (rebound) {
        if (rebound !== reading) this.__borrowedRows__?.write(address, rebound, local);
        reading = rebound;
        if (--pending.remaining === 0) this.__borrowed__ = undefined;
      }
    }
    const observation = new Proxy(reading, local ? this.__handler__ : this.__nonlocalHandler__);
    this.__observations__.write(instance, observation);
    return observation;
  }

  /**
   * Read the occupied row without forcing its deferred observation.
   * @param instance - Live lifetime in this version
   * @returns The row selected by this publication, when present.
   */
  readOccurrence(instance: InstanceId) {
    const address = this.__coordinates__.live.read(instance);
    return address === undefined ? undefined : this.__bindings__.readRow(address);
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
    yield* this.__coordinates__.order.range();
  }

  /** Visit each live reading in projector order. */
  *values(): MapIterator<FieldReading> {
    for (const [, reading] of this.entries()) yield reading;
  }

  /** Visit each selected lifetime with its sole live reading. */
  *entries(): MapIterator<[InstanceId, FieldReading]> {
    let rank = 0;
    for (const instance of this.keys()) {
      const reading = this.__readAt__(instance, rank++);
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

  /**
   * Bind a compact payload to its own publication root and parent.
   * @param reading - Immutable payload shared with an earlier version
   * @param local - Whether the observed context follows the compact scalar's reference contract
   * @returns Handler context pinned to the version that requests it
   */
  private __readContext__(reading: FieldReading, local: boolean): HandlerContext {
    const existing = this.__contexts__.read(reading.instance);
    if (existing) return existing;
    if (!(reading.context instanceof LocalReadingContext))
      throw new Error('Missing compact context for a local reading');
    const { dataPath, schemaPath, jsonSchema } = reading.context;
    const parent = local || reading.parent === undefined ? undefined : this.get(reading.parent);
    const context = local ? new Proxy(reading.context, this.__contextHandler__) : {
      dataPath, schemaPath, jsonSchema,
      parentValue: parent ? parent.output : null,
      parentJSONSchema: parent?.context.jsonSchema ?? null,
      rootValue: this.__anchor__.rootValue,
      rootJSONSchema: this.__anchor__.rootJSONSchema,
      context: this.__anchor__.context,
    };
    this.__contexts__.write(reading.instance, context);
    return context;
  }
}
