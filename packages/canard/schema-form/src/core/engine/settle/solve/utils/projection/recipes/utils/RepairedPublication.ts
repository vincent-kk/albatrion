import type { OrderedContributions } from '../OrderedContributions';

/** Identities of the inputs certified by the existing native repair. */
export class RepairedPublication {
  private static readonly __tokens__ = new WeakMap<OrderedContributions, object>();

  /**
   * Bind a regenerated range to the proved publication inputs of its predecessor.
   * @param prior - Native contributions consumed in the repair
   * @param next - Replacement contributions with the same publication inputs
   * @returns Nothing. The token retains neither contribution range.
   */
  static share(prior: OrderedContributions, next: OrderedContributions): void {
    if (prior === next) return;
    const token = this.__tokens__.get(prior) ?? {};
    this.__tokens__.set(prior, token);
    this.__tokens__.set(next, token);
  }

  /**
   * @param prior - Ordered child publications before the repair
   * @param next - Ordered child publications after the repair
   * @returns Whether the same repair certificate covers both child ranges.
   */
  static shares(prior: OrderedContributions, next: OrderedContributions): boolean {
    return prior === next || (this.__tokens__.has(prior) &&
      this.__tokens__.get(prior) === this.__tokens__.get(next));
  }
}
