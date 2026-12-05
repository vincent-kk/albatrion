import type { InstanceId } from '../../../types/address';
import type { FieldReading, HandlerContext } from '../../../types/solvedState';
import type { ProjectedField } from '../../types/projectedField';
import { PageVersion } from '../checkpoint/PageVersion';
import type { CheckpointVersion } from '../projection/candidate/rows/CheckpointRows';
import { OccurrenceFlag } from '../projection/candidate/rows/CheckpointRow';
import type { CheckpointSlotBindings } from './CheckpointSlotBindings';
import { LocalReadingContext } from './LocalReadingContext';
import { createReadingContextHandler } from './createReadingContextHandler';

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
      property === 'context' ? this.__readContext__(reading) : Reflect.get(reading, property, receiver),
  };

  /**
   * Pin the view to its selected checkpoint version.
   * @param coordinates - Completed candidate and reading addresses
   * @param __bindings__ - Pinned occurrence rows and their source bindings
   * @param anchor - Root data shared by every local context in the view
   */
  constructor(
    coordinates: Omit<CheckpointVersion, 'rows'>,
    private readonly __bindings__: CheckpointSlotBindings,
    private readonly __anchor__: Pick<HandlerContext, 'context' | 'rootValue' | 'rootJSONSchema'>,
  ) {
    super();
    this.__bindings__.finishReadings();
    this.__coordinates__ = coordinates;
    this.__contextHandler__ = createReadingContextHandler(__anchor__, (instance) => this.get(instance));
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
    const observed = this.__observations__.read(instance);
    if (observed) return observed;
    const address = this.__coordinates__.live.read(instance);
    const row = address === undefined ? undefined : this.__bindings__.readRow(address);
    const reading = row?.reading;
    if (!reading) return reading;
    if (!(row.flags & OccurrenceFlag.LocalReading) &&
      reading.context.rootValue === this.__anchor__.rootValue &&
      reading.context.rootJSONSchema === this.__anchor__.rootJSONSchema &&
      reading.context.context === this.__anchor__.context) return reading;
    const observation = new Proxy(reading, this.__handler__);
    this.__observations__.write(instance, observation);
    return observation;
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

  /**
   * 부착과 컨텍스트 · bind a reused payload to its own publication root and parent.
   * @param reading - Immutable payload shared with an earlier version
   * @returns Handler context pinned to the version that requests it
   */
  private __readContext__(reading: FieldReading): HandlerContext {
    const existing = this.__contexts__.read(reading.instance);
    if (existing) return existing;
    const original = reading.context;
    const context = original instanceof LocalReadingContext
      ? new Proxy(original, this.__contextHandler__)
      : {
          ...original,
          parentValue: reading.parent === undefined ? null : this.get(reading.parent)?.output,
          parentJSONSchema: reading.parent === undefined
            ? null : this.get(reading.parent)?.context.jsonSchema ?? null,
          rootValue: this.__anchor__.rootValue,
          rootJSONSchema: this.__anchor__.rootJSONSchema,
          context: this.__anchor__.context,
        };
    this.__contexts__.write(reading.instance, context);
    return context;
  }
}

/** Version-local contexts for occurrences selected by the attachment producer. */
export class AttachmentContexts {
  private readonly __rows__ = new Map<string, {
    readonly field: HandlerContext;
    readonly facets: ProjectedField['facets'];
    declarations?: Map<string, HandlerContext>;
  }>();

  /** 부착과 컨텍스트 · installs the exact field context at its preorder occurrence. */
  set(occurrence: string, field: HandlerContext, facets: ProjectedField['facets']): void {
    this.__rows__.set(occurrence, { field, facets });
  }

  /** 부착과 컨텍스트 · reads the reporting declaration bound in this version. */
  readDeclaration(occurrence: string, facet: number): ProjectedField['facets'][number] {
    const declaration = this.__rows__.get(occurrence)?.facets[facet];
    if (!declaration) throw new Error('Missing reporting declaration for an attached occurrence');
    return declaration;
  }

  /** 부착과 컨텍스트 · returns a shared field context or a memoized declaration context. */
  get(occurrence: string, schemaPath?: string): HandlerContext {
    const row = this.__rows__.get(occurrence);
    if (!row) throw new Error('Missing context for an attached occurrence');
    if (schemaPath === undefined) return row.field;
    const declarations = row.declarations ??= new Map();
    const prior = declarations.get(schemaPath);
    if (prior) return prior;
    const bound = { ...row.field, schemaPath };
    declarations.set(schemaPath, bound);
    return bound;
  }
}
