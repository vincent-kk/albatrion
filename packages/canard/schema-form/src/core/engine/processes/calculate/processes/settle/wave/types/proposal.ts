import type { InjectionWrite } from '../../../../structures/state/types/injectionState';

/** One write that ended at a node or inside its value. */
interface ProposedWrite {
  /** The names from the node to the end of the address, which lie in the value of the node. */
  readonly names: readonly string[];
  /** What the handler gave, with who gave it. */
  readonly write: InjectionWrite;
}

/**
 * The writes that no later one replaced, in their order. Each has the number of names of its address that lead to what it
 * changed, undefined while it changed nothing.
 */
export type Touches = Map<InjectionWrite, number | undefined>;

/**
 * How a node is edited. A container that `stands`, and one a write below had to make, take the edits of the addresses
 * below them one by one, so a field no write names is left as it is. A `whole` value replaces everything at and below the
 * address, and a later write below edits that value. A made container becomes whole by a write of the whole; a whole
 * value never becomes made, also when it cleared the address before.
 */
export type NodeEdit =
  | { readonly form: 'stands' }
  | {
      readonly form: 'made';
      /** What it starts as. */
      readonly container: Readonly<Record<string, unknown>> | readonly unknown[];
    }
  | {
      readonly form: 'whole';
      /** The value; undefined clears the address. */
      readonly value: unknown;
      /** Whether a write had to make a container inside the value. */
      readonly hasOpened?: boolean;
      /** Whether the value is what stood there, edited inside, and not one a write gave the address. */
      readonly isEdited?: boolean;
      /** Whether the value is the result of the field's own formula, which is stored without a comparison. */
      readonly isOwnResult?: boolean;
    };

/** What a wave proposes at one address, for the readers. */
export interface ProposedNode {
  /** Who has the address: a field, or the object or the list `id` itself at a name no field takes. */
  readonly ownerKind: 'field' | 'container';
  /** The field, or the container that has the address. */
  readonly id: number;
  /** The key or the position in the container, empty for a field. */
  readonly name: string;
  /** What becomes of the value at the address. */
  readonly edit: NodeEdit;
  /** The edited addresses below a container that stands or was made. */
  readonly edits: ReadonlyMap<string, ProposedNode>;
  /** The writes of the handlers that ended here. */
  readonly writes: readonly ProposedWrite[];
}

/** A node while the wave is folded. */
export interface ProposalNode extends ProposedNode {
  /** Changes with every write that ends here or passes through. */
  edit: NodeEdit;
  /** Grows with the addresses the writes reach. */
  readonly edits: Map<string, ProposalNode>;
  /** Grows in the order of the wave. */
  readonly writes: ProposedWrite[];
}

/** The writes of one wave, folded in their order before anything is protected or installed. */
export interface Proposal {
  /** The address of the form itself. */
  readonly root: ProposalNode;
  /** The containers this proposal made or copied, which it edits in place. */
  readonly copies: WeakSet<object>;
  /**
   * The objects of whole values that stand where an earlier write of the wave had ended the object before. What stood
   * there has no part in them, however much they look like it.
   */
  readonly fresh: WeakSet<object>;
}

/** What the installation of a proposal reads and notes. */
export interface Installation extends Pick<Proposal, 'fresh'> {
  /** Gains every write that changed the value at its address. */
  readonly touches: Touches;
}
