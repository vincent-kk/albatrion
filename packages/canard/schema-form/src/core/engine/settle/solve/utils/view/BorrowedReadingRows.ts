import type { FieldReading } from '../../../types/solvedState';
import type { PageEditor } from '../checkpoint/PageEditor';
import type { CheckpointRow } from '../projection/candidate/rows/CheckpointRow';

/** Publish observed borrowed readings through the existing row editor. */
export class BorrowedReadingRows {
  /**
   * Bind by cell ownership without pinning the selected predecessor.
   * @param __rows__ - Existing editor shared with installed slot bindings
   */
  constructor(private readonly __rows__: PageEditor<CheckpointRow>) {}

  /**
   * Replace an observed payload at the same live coordinate.
   * @param address - Selected row address in the current checkpoint
   * @param reading - Rebound reading for the exact version
   * @param local - Whether the reading owns a compact, version-neutral context
   * @returns Nothing. The displaced payload may be released with its earlier version.
   */
  write(address: number, reading: FieldReading, local: boolean): void {
    const row = this.__rows__.read(address);
    if (!row) throw new Error('Missing borrowed row during materialization');
    const next = row.completeReading(this.__rows__.cellOwner, row.source, reading, local);
    if (next !== row) this.__rows__.write(address, next);
  }

  /** @returns The exact currently installed row version, including observed payloads. */
  seal() {
    return this.__rows__.seal();
  }
}
