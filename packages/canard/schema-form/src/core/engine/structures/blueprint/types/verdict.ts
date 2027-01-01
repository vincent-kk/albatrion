import type { BlueprintGate } from './node';

/** The container a declaration gives children of: named ones or positions. */
export type ContainerKind = 'object' | 'array';

/** What an open alternative, or a piece in one, asks to take a container of one kind. */
export interface Verdict {
  /** Conditions of the field that all have to hold; none where it always takes the container. */
  readonly askedGates: readonly BlueprintGate[];
  /** The same for two that ask the same. */
  readonly name: string;
}
