import type { ProjectedField } from '../../../types/projectedField';
import { ChildFrontier, readChildFrontier } from '../discovery/childFrontier';
import type { ChildContribution } from './projectionRecipe';

/** An ordered segment of contributions and the combined reach of its children. */
type Segment = {
  readonly length: number;
  readonly frontier: ChildFrontier;
} & (
  | { readonly contribution: ChildContribution }
  | { readonly left: Segment; readonly right: Segment }
);

/** An immutable branch version, sharing the segments outside a repaired position. */
export class BranchContributions {
  /** The root is absent when the layout has no contributions. */
  private constructor(private readonly segment: Segment | undefined) {}

  /** Bind the ordered contributions of a new layout. */
  static from(children: readonly ChildContribution[]): BranchContributions {
    return new BranchContributions(
      children.length ? this.build(children, 0, children.length) : undefined,
    );
  }

  /** Count of existing typed child positions. */
  get length(): number {
    return this.segment?.length ?? 0;
  }

  /** Whether any contribution carries a particular discovery channel. */
  has(frontier: ChildFrontier): boolean {
    return ((this.segment?.frontier ?? 0) & frontier) !== 0;
  }

  /** Read the installed contribution at an authored ordinal. */
  at(ordinal: number): ChildContribution | undefined {
    let segment = this.segment;
    if (ordinal < 0 || ordinal >= this.length) return undefined;
    while (segment && 'left' in segment) {
      const { left, right } = segment;
      if (ordinal < left.length) segment = left;
      else {
        ordinal -= left.length;
        segment = right;
      }
    }
    return segment?.contribution;
  }

  /** Copy the spine of a changed ordinal while keeping all unaffected segments. */
  replacing(
    ordinal: number,
    contribution: ChildContribution,
  ): BranchContributions {
    const previous = this.at(ordinal);
    if (!this.segment || !previous || previous === contribution) return this;
    return new BranchContributions(
      BranchContributions.replace(this.segment, ordinal, contribution),
    );
  }

  /** Observe authored order, pruning segments outside the requested channel. */
  *fields(
    frontier: ChildFrontier = ChildFrontier.All,
  ): IterableIterator<ProjectedField> {
    for (const child of this.entries(frontier)) yield child.field;
  }

  /** Enumerate ordered contributions when the whole branch is requested or rebound. */
  *entries(
    frontier: ChildFrontier = ChildFrontier.All,
  ): IterableIterator<ChildContribution> {
    if (!this.segment) return;
    const pending = [this.segment];
    while (pending.length) {
      const segment = pending.pop();
      if (
        !segment ||
        (frontier !== ChildFrontier.All && !(segment.frontier & frontier))
      )
        continue;
      if ('contribution' in segment) yield segment.contribution;
      else pending.push(segment.right, segment.left);
    }
  }

  /** Build one segment whose endpoints are known to be present. */
  private static build(
    children: readonly ChildContribution[],
    from: number,
    to: number,
  ): Segment {
    if (to - from === 1) return leaf(children[from]);
    const middle = from + Math.floor((to - from) / 2);
    return combine(
      this.build(children, from, middle),
      this.build(children, middle, to),
    );
  }

  /** Keep the untouched segment when replacing one previously bound ordinal. */
  private static replace(
    segment: Segment,
    ordinal: number,
    contribution: ChildContribution,
  ): Segment {
    if ('contribution' in segment) return leaf(contribution);
    const { left, right } = segment;
    return ordinal < left.length
      ? combine(this.replace(left, ordinal, contribution), right)
      : combine(left, this.replace(right, ordinal - left.length, contribution));
  }
}

/** Read all channel facts when binding or replacing a single contribution. */
function leaf(contribution: ChildContribution): Segment {
  return {
    length: 1,
    frontier: readChildFrontier(contribution.field),
    contribution,
  };
}

/** The ordered segment summarizes precisely the channels of its two sides. */
function combine(left: Segment, right: Segment): Segment {
  return {
    length: left.length + right.length,
    frontier: left.frontier | right.frontier,
    left,
    right,
  };
}
