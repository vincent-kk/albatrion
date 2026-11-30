import type {
  BlueprintChildEntry,
  PropertyDeclaration,
} from '../../../blueprint';

/** Hosts introduced along the current projected occurrence, including reusable template addresses. */
export interface GateFrame {
  /** Concrete address reached by projection. */
  readonly pointer: string;
  /** Authored addresses introduced at this concrete node. */
  readonly addresses: ReadonlySet<string>;
  /** Referring edge that binds the template's inherited gates at this occurrence. */
  readonly entry?: BlueprintChildEntry;
  /** Enclosing frame survives repeated uses of the same child template. */
  readonly parent?: GateFrame;
}

/** A member's position in the tuple of a virtual group that declares its controls. */
export interface TupleElement {
  /** Position of the member in the group's `fields`. */
  readonly index: number;
  /** Number of members, the length a group `derived` result must have. */
  readonly length: number;
}

/** Authored contribution with a concrete host for child-addressed controls. */
export interface BoundDeclaration extends PropertyDeclaration {
  /** Bound pointer of the owner or virtual group that declares these controls for this field. */
  readonly controlHost?: string;
  /** Projected ancestry used to locate inherited gate hosts. */
  readonly frame?: GateFrame;
  /** Present when a virtual group declares these controls; its `derived` supplies this element. */
  readonly tupleElement?: TupleElement;
}
