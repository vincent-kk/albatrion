import type { PropertyDeclaration } from '../../../blueprint';

/** Hosts introduced along the current projected occurrence, including reusable template addresses. */
export interface GateFrame {
  /** Concrete address reached by projection. */
  readonly pointer: string;
  /** Authored addresses introduced at this concrete node. */
  readonly addresses: ReadonlySet<string>;
  /** Enclosing frame survives repeated uses of the same child template. */
  readonly parent?: GateFrame;
}

/** Authored contribution with a concrete host for child-addressed controls. */
export interface BoundDeclaration extends PropertyDeclaration {
  /** Bound parent pointer for controls declared on an owner rather than this field. */
  readonly controlHost?: string;
  /** Projected ancestry used to locate inherited gate hosts. */
  readonly frame?: GateFrame;
}
