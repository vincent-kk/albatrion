import type { PropertyDeclaration, SchemaTypeName } from '../../../blueprint';

/** One projected frame, linked to its parent by the incoming schema edge. */
export interface GateFrame {
  /** Pointer whose data can be read from this frame. */
  readonly pointer: string;
  /** Enclosing frame, absent at the root. */
  readonly parent?: GateFrame;
}

/** A member's position in the tuple of a virtual group that declares its controls. */
export interface TupleElement {
  /** Group address at which an evaluation failure is reported. */
  readonly groupPointer: string;
  /** Position of the member in the group's `fields`. */
  readonly index: number;
  /** Number of members, the length a group `derived` result must have. */
  readonly length: number;
}

/** Authored contribution with a concrete host for child-addressed controls. */
export interface BoundDeclaration extends PropertyDeclaration {
  /** Unconditional type restriction of this route, when one is supplied. */
  readonly typeAnchor?: readonly SchemaTypeName[];
  /** Bound pointer of the owner or virtual group that declares these controls for this field. */
  readonly controlHost?: string;
  /** Concrete frame from which this declaration's relative gate hosts are reached. */
  readonly gateFrame: GateFrame;
  /** Present when a virtual group declares these controls; its `derived` supplies this element. */
  readonly tupleElement?: TupleElement;
}
