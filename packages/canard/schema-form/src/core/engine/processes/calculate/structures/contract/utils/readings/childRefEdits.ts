import type { OccurrenceRef } from '../../types/calculator';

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

/** Changed places of a child list with the order they stand in. */
export interface ChildRefLayout {
  /** The changed places at the committed boundary. */
  readonly edits: readonly ChildRefEdit[];
  /** Reads the layout position of a current lifetime of the list. */
  readonly readPosition: (ref: OccurrenceRef) => number;
}

/** Changed places are private publication evidence associated with the new immutable child list. */
export const childRefEdits = new WeakMap<readonly OccurrenceRef[], ChildRefLayout>();
