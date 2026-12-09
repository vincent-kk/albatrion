import { PageVersion } from '../../../checkpoint/PageVersion';
import type { ReadVisitor } from '../../../graph/equationDependencies/indexEquationReads/visitEquationReads';
import type { CheckpointRange } from './CheckpointRow';

/** Each fact is a reader/channel header and its writer address, with a suffix position if needed. */
export type DemandCell = number | string;

/** Stable channel codes in the order of the index's typed buckets. */
const CHANNELS: readonly Parameters<ReadVisitor>[0][] =
  ['published', 'raw', 'inherited', 'defaults', 'initial', 'strategy', 'admission', 'suffixes', 'context', 'subtreeRaw'];

/** Forward registrations are packed into the pages addressed by their occurrence rows. */
export class CheckpointDemands {
  private readonly __pages__;
  private readonly __isCold__: boolean;
  private readonly __edits__ = new Map<number, { range: CheckpointRange; cells: DemandCell[] }>();

  /**
   * Open shared incidence pages for this layout's reached registrations.
   * @param previous - Sealed incidence coordinates of the preceding layout
   * @param __count__ - First unused address
   */
  constructor(previous: PageVersion<DemandCell> | undefined, private __count__: number) {
    this.__pages__ = (previous ?? new PageVersion<DemandCell>()).edit();
    this.__isCold__ = previous === undefined;
  }

  /**
   * Register one already bound fact at its final occurrence address.
   * @param address - Row owning the reading occurrence
   * @param range - Row's earlier incidence span, or zero for a new row
   * @param reader - Stable reader identity installed in inverse buckets
   * @param facts - Ordered typed writer addresses consumed by the reader
   * @returns Final row range during initialization, or absence for a staged edit
   */
  append(
    address: number,
    range: CheckpointRange,
    reader: number,
    facts: readonly Parameters<ReadVisitor>[],
  ): CheckpointRange | undefined {
    if (this.__isCold__) {
      const count = typeof range === 'number' ? range % 64 : range.count;
      const previous = typeof range === 'number' ? Math.floor(range / 64) : range.start;
      const start = count > 0 && previous + count === this.__count__ ? previous : this.__count__;
      if (start !== previous)
        for (let index = 0; index < count; index++) {
          this.__pages__.write(this.__count__++, this.__pages__.read(previous + index));
          this.__pages__.write(previous + index, undefined);
        }
      for (const fact of facts) {
        this.__pages__.write(this.__count__++, reader * CHANNELS.length + CHANNELS.indexOf(fact[0]));
        this.__pages__.write(this.__count__++, fact[1]);
        if (fact[0] === 'suffixes') this.__pages__.write(this.__count__++, fact[2]);
      }
      return this.__range__(start, this.__count__ - start);
    }
    const cells = this.__open__(address, range);
    for (const fact of facts) {
      cells.push(reader * CHANNELS.length + CHANNELS.indexOf(fact[0]), fact[1]);
      if (fact[0] === 'suffixes') cells.push(fact[2]);
    }
    return undefined;
  }

  /**
   * Visit readers in one installed range without reconstructing equations or their facts.
   * @param range - Prior range owned by the addressed occurrence
   */
  *readers(range: CheckpointRange): IterableIterator<number> {
    const count = typeof range === 'number' ? range % 64 : range.count;
    const start = typeof range === 'number' ? Math.floor(range / 64) : range.start;
    let previous: number | undefined;
    for (let offset = 0; offset < count;) {
      const header = this.__pages__.read(start + offset);
      if (typeof header !== 'number') throw new Error('Invalid incidence header');
      const reader = Math.floor(header / CHANNELS.length);
      if (reader !== previous) yield reader;
      previous = reader;
      offset += CHANNELS[header % CHANNELS.length] === 'suffixes' ? 3 : 2;
    }
  }

  /**
   * Retire one reader, consuming the actual stored facts before dropping them.
   * @param address - Earlier occurrence owning the registrations
   * @param range - That occurrence's preceding packed range
   * @param reader - Reader identity to withdraw
   * @param visit - Removes the matching inverse bucket entries
   */
  withdraw(address: number, range: CheckpointRange, reader: number, visit: ReadVisitor): void {
    if (!range) return;
    const cells = this.__open__(address, range);
    let write = 0;
    for (let read = 0; read < cells.length;) {
      const header = cells[read++];
      const key = cells[read++];
      if (typeof header !== 'number' || typeof key !== 'string')
        throw new Error('Invalid checkpoint demand address');
      const channel = CHANNELS[header % CHANNELS.length];
      const position = channel === 'suffixes' ? cells[read++] : undefined;
      if (Math.floor(header / CHANNELS.length) === reader) {
        if (channel !== 'suffixes') visit(channel, key);
        else if (typeof position === 'number') visit(channel, key, position);
      } else {
        cells[write++] = header;
        cells[write++] = key;
        if (position !== undefined) cells[write++] = position;
      }
    }
    cells.length = write;
  }

  /**
   * Install final positions and seal the forward directory.
   * @param install - Connects each reached incidence range to its occurrence row
   * @returns Sealed pages and the next available position
   */
  finish(install: (address: number, range: CheckpointRange) => void) {
    for (const [address, { range, cells }] of this.__edits__) {
      const priorCount = typeof range === 'number' ? range % 64 : range.count;
      const priorStart = typeof range === 'number' ? Math.floor(range / 64) : range.start;
      const start = cells.length <= priorCount ? priorStart : this.__count__;
      if (start !== priorStart)
        for (let index = 0; index < priorCount; index++)
          this.__pages__.write(priorStart + index, undefined);
      if (start === this.__count__) this.__count__ += cells.length;
      const length = start === priorStart ? Math.max(priorCount, cells.length) : cells.length;
      for (let index = 0; index < length; index++)
        if (cells[index] !== this.__pages__.read(start + index))
          this.__pages__.write(start + index, cells[index]);
      install(address, this.__range__(start, cells.length));
    }
    this.__edits__.clear();
    return { pages: this.__pages__.seal(), count: this.__count__ };
  }

  /** Address inline spans and leave exceptionally wide ranges to explicit coordinates. */
  private __range__(start: number, count: number): CheckpointRange {
    return count === 0 ? 0 : start < 2 ** 23 && count < 64
      ? start * 64 + count : { start, count };
  }

  /**
   * Collect the earlier span only when its row is edited.
   * @param address - Reached occurrence address
   * @param range - Earlier range owned by that row
   * @returns Mutable sequence in the earlier registration order
   */
  private __open__(address: number, range: CheckpointRange): DemandCell[] {
    const edit = this.__edits__.get(address);
    if (edit) return edit.cells;
    const count = typeof range === 'number' ? range % 64 : range.count;
    const start = typeof range === 'number' ? Math.floor(range / 64) : range.start;
    const cells: DemandCell[] = [];
    for (let index = 0; index < count; index++) {
      const cell = this.__pages__.read(start + index);
      if (cell === undefined) throw new Error('Missing checkpoint demand cell');
      cells.push(cell);
    }
    this.__edits__.set(address, { range, cells });
    return cells;
  }
}
