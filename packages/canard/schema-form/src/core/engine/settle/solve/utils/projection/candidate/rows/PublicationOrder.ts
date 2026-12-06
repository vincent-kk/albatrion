import type { InstanceId } from '../../../../../types/address';
import { PublicationLinks } from './utils/publication/PublicationLinks';
import type { PublicationBranch, PublicationNode } from './utils/publication/PublicationNode';
import { PublicationSlot } from './utils/publication/PublicationSlot';
import { publicationSize } from './utils/publication/publicationSize';
import { readPublicationAt } from './utils/publication/readPublicationAt';
import { readPublicationFirst } from './utils/publication/readPublicationFirst';
import { readPublicationRange } from './utils/publication/readPublicationRange';
import { slicePublication } from './utils/publication/slicePublication';

/** Sealed first-publication order with rank links addressed by stable lifetimes and gaps. */
export class PublicationOrder {
  /**
   * Pin the occupied order and the parent pages of that same version.
   * @param __root__ - Balanced order of live lifetimes
   * @param __links__ - Parent links for existing leaves and branch separators
   * @param bound - Exclusive upper bound of every member lifetime; a lifetime at or above it is not a member
   */
  constructor(
    private readonly __root__?: PublicationNode,
    private readonly __links__ = new PublicationLinks(),
    readonly bound: InstanceId = 0,
  ) {}

  /** @returns Number of live leaves in this order. */
  get size(): number { return publicationSize(this.__root__); }

  /**
   * Read a contiguous interval using only the two boundary spines.
   * @param start - Inclusive live rank
   * @param end - Exclusive live rank
   * @returns Shared subtree representing those selected leaves.
   */
  slice(start: number, end: number): PublicationNode | undefined {
    return slicePublication(this.__root__, start, end);
  }

  /**
   * Read all selected lifetimes within a rank interval.
   * @param start - Inclusive live rank
   * @param end - Exclusive live rank
   * @returns The requested ordered members.
   */
  range(start = 0, end = this.size): Generator<InstanceId> {
    return readPublicationRange(this.__root__, start, end);
  }

  /**
   * Read the lifetime at one first-publication rank.
   * @param rank - Position within this version's live order
   * @returns Its lifetime or absence when outside this order.
   */
  read(rank: number): InstanceId | undefined {
    // An order holds no holes, so a rank is a position.
    return readPublicationAt(this.__root__, rank);
  }

  /**
   * Resolve the current rank of a live lifetime through the selected parent links.
   * @param instance - Lifetime identity whose row can survive a splice
   * @returns Its rank or absence when it does not belong to this order.
   */
  position(instance: InstanceId): number | undefined {
    if (this.__root__ === instance) return 0;
    let node: PublicationNode = instance;
    let parent = this.__links__.read(instance, PublicationSlot.Leaf);
    if (!parent) return undefined;
    let rank = 0;
    for (; parent; parent = this.__links__.read(parent.key, parent.slot)) {
      if (parent.right === node) rank += publicationSize(parent.left);
      node = parent;
    }
    return rank;
  }

  /**
   * Select the newly ordered tree and retire links of the departed lifetimes.
   * @param root - Current tree assembled from sealed intervals and reached batches
   * @param departed - Exact complement of the selected prior intervals
   * @param bound - Exclusive upper bound of the new members: this order's bound or above every lifetime born into it
   * @returns A version sharing all untouched subtree interiors and link pages.
   */
  replace(root: PublicationNode | undefined, departed: readonly InstanceId[], bound: InstanceId): PublicationOrder {
    if (this.__root__ === root) return this;
    const links = this.__links__.edit();
    for (const instance of departed) {
      links.write(instance, PublicationSlot.Leaf, undefined);
      links.write(instance, PublicationSlot.RightStart, undefined);
    }
    // An order holds no holes, so every branch is keyed by the head of its right subtree.
    const first = readPublicationFirst(root);
    if (first !== undefined) links.write(first, PublicationSlot.RightStart, undefined);
    if (root !== undefined) this.__relink__(root, links);
    return new PublicationOrder(root, links.seal(), bound);
  }

  /**
   * Attach a changed branch and stop at the interior of a shared subtree.
   * @param node - Root of the currently reached subtree
   * @param links - Private writer to the current parent pages
   * @param parent - Parent of this node in the completed order
   * @returns Nothing. Differences from the selected predecessor are recorded.
   * @throws Error when the tree holds a hole, which has no lifetime to key its link.
   */
  private __relink__(node: PublicationNode, links: PublicationLinks, parent?: PublicationBranch): void {
    if (typeof node === 'number') {
      links.write(node, PublicationSlot.Leaf, parent);
      return;
    }
    if ('gap' in node || node.slot !== PublicationSlot.RightStart) throw new Error('A publication order holds no holes');
    const before = this.__links__.read(node.key, node.slot);
    links.write(node.key, node.slot, parent);
    if (before && (before.left === node || before.right === node) || this.__root__ === node) return;
    this.__relink__(node.left, links, node);
    this.__relink__(node.right, links, node);
  }
}
