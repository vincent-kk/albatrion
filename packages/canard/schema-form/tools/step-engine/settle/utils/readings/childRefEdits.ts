import type { OccurrenceRef } from '../../types/engineContract/formEngine';

/** Changed links of a published child list, in the order they were applied to its preceding list. */
export interface ChildRefEdit {
  /** The name shared by the old and new lifetime at the place. */
  readonly key: string;
  /** The lifetime removed at the place, if it held one. */
  readonly before: OccurrenceRef | undefined;
  /** The lifetime installed at the place, if it now holds one. */
  readonly after: OccurrenceRef | undefined;
  /** The place in layout order, shared by both lifetimes. */
  readonly position: number;
}

/** Lookups from a current lifetime to its layout position. */
export interface ChildRefLayout {
  /** The changed places at the committed boundary. */
  readonly edits: readonly ChildRefEdit[];
  /** Occurrence by lifetime reference. */
  readonly ids: readonly number[];
  /** Address by occurrence. */
  readonly slots: readonly number[];
  /** Layout position by address. */
  readonly order: readonly number[];
}

/** Changed places are private publication evidence associated with the new immutable child list. */
export const childRefEdits = new WeakMap<readonly OccurrenceRef[], ChildRefLayout>();
