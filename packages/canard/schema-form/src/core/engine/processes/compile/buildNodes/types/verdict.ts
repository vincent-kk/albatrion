import type { BlueprintGate } from '../../../../structures/blueprint';

/** What an open alternative, or a piece in one, asks to take a container of one kind. */
export interface Verdict {
  /** Conditions of the field that all have to hold; none where it always takes the container. */
  readonly asked: readonly BlueprintGate[];
  /** The same for two that ask the same. */
  readonly name: string;
}
