import type { FieldNodeRecord } from '../../../../../../../structures/record';

/** Each entry contains the same record type as its owner. */
interface RecordChildOrders {
  /** Read a continuing parent's private list. */
  get<Self extends FieldNodeRecord<Self>>(node: Self): readonly Self[] | undefined;
  /** Keep the full order when the parent's layout is installed. */
  set<Self extends FieldNodeRecord<Self>>(node: Self, children: readonly NoInfer<Self>[]): void;
  /** Drop the list when the parent no longer has a layout. */
  delete(node: object): boolean;
}

/** Each record's private layout order, independent of edits to the published array. */
export const recordChildOrders: RecordChildOrders = new WeakMap<object>();
