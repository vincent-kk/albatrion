import type { InjectionWrite } from '../../../../structures/state/types/injectionState';

/** One write that ended at a node or inside its value. */
export interface ProposedWrite {
  /** The names from the node to the end of the address, which lie in the value of the node. */
  readonly names: readonly string[];
  readonly write: InjectionWrite;
}

/**
 * What a wave proposes at one address. A container that stands keeps what no write names, so its node holds only the
 * edited addresses below it. Any other node holds a whole value, and a later write below it edits that value.
 */
export interface ProposalNode {
  /** Who has the address: a field, or the object or the list `id` itself at a name no field takes. */
  readonly owner: 'field' | 'container';
  /** The field, or the container that has the address. */
  readonly id: number;
  /** The key or the position in the container, empty for a field. */
  readonly name: string;
  /** The edited addresses below a container that stands. */
  readonly edits: Map<string, ProposalNode>;
  /** The writes of the handlers here since the address was last given as a whole. */
  writes: ProposedWrite[];
  isWhole: boolean;
  /** The whole value; undefined clears the address. */
  value: unknown;
  /** Whether a write had to make a container inside the value. */
  isOpened: boolean;
  /** Whether the value is the result of the field's own formula, which is stored without a comparison with what stands. */
  isCalculated: boolean;
}

/** The writes of one wave, folded in their order before anything is protected or installed. */
export interface Proposal {
  readonly root: ProposalNode;
  /** The containers this proposal made or copied, which it edits in place. */
  readonly copies: WeakSet<object>;
}
