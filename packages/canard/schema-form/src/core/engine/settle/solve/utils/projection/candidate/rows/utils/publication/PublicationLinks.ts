import { CheckpointRadix } from '../../CheckpointRadix';
import type { PublicationNode } from './PublicationNode';

type Branch = Exclude<PublicationNode, number>;
interface LinkPage {
  mask: number;
  parents: Branch[];
}

/**
 * Count occupied offsets below the requested bit using parallel byte sums.
 * @param mask - Signed bitmap of occupied offsets
 * @param bit - Single bit of the requested offset
 * @returns Position within the packed parent array.
 */
function indexBefore(mask: number, bit: number): number {
  let value = mask & (bit - 1);
  value -= (value >>> 1) & 0x55555555;
  value = (value & 0x33333333) + ((value >>> 2) & 0x33333333);
  return (((value + (value >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
}

/** Sparse parent links with a packed page for each 32 stable branch and lifetime addresses. */
export class PublicationLinks {
  /**
   * Pin shared ancestor links to one order version.
   * @param __pages__ - Occupied parent-link pages by complete block address
   * @param __edits__ - Private writable pages while assembling the new version
   */
  constructor(
    private readonly __pages__ = new CheckpointRadix<Readonly<LinkPage>>(),
    private readonly __edits__ = new Map<string, LinkPage>(),
  ) {}

  /**
   * Find the parent of a lifetime or of the gap anchored by that lifetime.
   * @param key - Stable lifetime identifying the node
   * @param branch - Whether the key is a gap rather than a leaf
   * @returns Parent branch, or absence at the root or outside this order.
   */
  read(key: number, branch: boolean): Branch | undefined {
    const page = this.__pages__.get(String(Math.floor(key / 16)));
    const bit = 1 << ((key % 16) * 2 + Number(branch));
    return page && (page.mask & bit) ? page.parents[indexBefore(page.mask, bit)] : undefined;
  }

  /**
   * Update one link through the private page of its selected block.
   * @param key - Stable lifetime identifying the node
   * @param branch - Whether the key addresses the matching gap
   * @param parent - New parent or absence when disconnected
   * @returns Nothing. The preceding page is untouched.
   */
  write(key: number, branch: boolean, parent: Branch | undefined): void {
    const block = String(Math.floor(key / 16));
    const bit = 1 << ((key % 16) * 2 + Number(branch));
    let page = this.__edits__.get(block);
    if (!page) {
      if (this.read(key, branch) === parent) return;
      const previous = this.__pages__.get(block);
      page = { mask: previous?.mask ?? 0, parents: previous?.parents.slice() ?? [] };
      this.__edits__.set(block, page);
    }
    const index = indexBefore(page.mask, bit);
    const present = (page.mask & bit) !== 0;
    if (parent) {
      page.parents.splice(index, Number(present), parent);
      page.mask |= bit;
    } else if (present) {
      page.parents.splice(index, 1);
      page.mask &= ~bit;
    }
  }

  /** @returns A private editor over the immutable selected links. */
  edit(): PublicationLinks {
    return new PublicationLinks(this.__pages__);
  }

  /** @returns A successor that shares sealed pages and drops completely vacant blocks. */
  seal(): PublicationLinks {
    let pages = this.__pages__;
    for (const [block, page] of this.__edits__)
      pages = pages.with(block, page.mask ? page : undefined);
    this.__edits__.clear();
    return new PublicationLinks(pages);
  }
}
