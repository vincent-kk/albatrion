import type { RefObject } from 'react';

import type { SnapshotComparison } from '../types/snapshotComparison';

/** Snapshot and comparison policy belong to one committed render. */
type SnapshotRecord<Input extends object | undefined> = {
  /** The value to expose through the public snapshot ref. */
  value: Input;
  /** The pinned settings, or null until an actual comparison commits. */
  comparison: SnapshotComparison<Input> | null;
};

/** Owns the target that publishes the snapshot and its comparison policy together. */
export class SnapshotCommit<Input extends object | undefined> {
  /** The record last published to the snapshot ref. */
  private __current__: SnapshotRecord<Input>;
  /** Public snapshot storage retains its ordinary writable ref shape. */
  private readonly __reference__: RefObject<Input>;

  /**
   * Initialize an unpinned comparison record for the mounting render.
   * @param reference - Public storage owned by the consuming hook.
   * @param input - The mounting render's input.
   */
  constructor(reference: RefObject<Input>, input: Input) {
    this.__reference__ = reference;
    this.__current__ = { value: input, comparison: null };
  }

  /** Last committed comparison and snapshot. */
  get current(): SnapshotRecord<Input> {
    return this.__current__;
  }

  /**
   * Publish both parts from the same commit effect.
   * @param value - The record computed by the render being committed.
   */
  set current(value: SnapshotRecord<Input>) {
    this.__current__ = value;
    this.__reference__.current = value.value;
  }
}
