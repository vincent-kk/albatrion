import { PageVersion } from '../../checkpoint/PageVersion';
import type { FieldPath } from '../../../../types/address';
import type { ProjectedField } from '../../../types/projectedField';
import { ChildFrontier, readChildFrontier } from '../discovery/childFrontier';
import { BranchContributions } from './BranchContributions';
import type { OrderedContributions } from './OrderedContributions';
import type { ChildContribution } from './projectionRecipe';

/** Local observation of an ordered row range with edits at demanded addresses. */
export class PageContributions implements OrderedContributions {
  /**
   * Borrow stable coordinates and delay each binding until a consumer asks for it.
   * @param length - Number of contributions in projector order
   * @param __read__ - Materialize one demanded ordinal in this projection
   * @param __frontierAt__ - Discovery channels available at one sealed ordinal
   * @param __channels__ - Union of present channels before any local edit
   * @param __publishesTuples__ - Whether virtual members publish separate tuples
   * @param __findOrdinal__ - Address a typed token in the retained group
   * @param origin - The sealed predecessor range opened by this contribution
   * @param __edits__ - Current layout's changed contributions
   * @param changedOrdinals - Ordered union of native edits relative to the sealed source range
   * @param publicationOrdinals - Repaired positions whose inputs change publication
   */
  constructor(
    readonly length: number,
    private readonly __read__: (ordinal: number) => ChildContribution | undefined,
    private readonly __frontierAt__: (ordinal: number) => ChildFrontier,
    private readonly __channels__: ChildFrontier,
    private readonly __publishesTuples__: boolean,
    private readonly __findOrdinal__: (token: FieldPath[number]) => number | undefined,
    readonly origin: object,
    private readonly __edits__ = new PageVersion<ChildContribution>(),
    readonly changedOrdinals: readonly number[] = [],
    readonly publicationOrdinals: readonly number[] = changedOrdinals,
  ) {}

  /**
   * Test whether this range can contain a demanded channel.
   * @param frontier - Exact discovery or publication channel
   * @returns Whether to inspect the interested positions
   */
  has(frontier: ChildFrontier): boolean {
    return (this.__channels__ & frontier) !== 0;
  }

  /**
   * Locate a typed position in the shared range.
   * @param token - Source path segment within this group
   * @returns Its ordered contribution position, if present
   */
  findOrdinal(token: FieldPath[number]): number | undefined {
    return this.__findOrdinal__(token);
  }

  /**
   * Read one contribution without opening the others.
   * @param ordinal - Child position in projector order
   * @returns The bound child, if this position exists
   */
  at(ordinal: number): ChildContribution | undefined {
    return this.__edits__.read(ordinal) ?? this.__read__(ordinal);
  }

  /**
   * Write all reached positions through the same private contribution editor.
   * @param changes - Selected replacements in projector order
   * @param publicationChanges - Repair edits that change publication, or absence for uncompared edits
   * @returns A new contribution range that shares unchanged pages
   */
  patching(changes: readonly (readonly [number, ChildContribution])[],
    publicationChanges?: ReadonlySet<number>,
  ): PageContributions {
    if (!changes.length) return this;
    const edits = this.__edits__.edit();
    const reached = new Set(this.changedOrdinals);
    const published = publicationChanges?.size ? new Set(this.publicationOrdinals) : undefined;
    let channels = this.__channels__;
    for (const [ordinal, contribution] of changes) {
      edits.write(ordinal, contribution);
      reached.add(ordinal);
      if (publicationChanges?.has(ordinal)) published?.add(ordinal);
      channels |= readChildFrontier(contribution.field, this.__publishesTuples__);
    }
    const changed = [...reached].sort((left, right) => left - right);
    const publication = publicationChanges === undefined ? changed :
      published ? [...published].sort((left, right) => left - right) : this.publicationOrdinals;
    return new PageContributions(this.length, this.__read__, this.__frontierAt__,
      channels, this.__publishesTuples__, this.__findOrdinal__, this.origin, edits.seal(),
      changed, publication);
  }

  /**
   * Rebuild addresses from a new grouping.
   * @param children - Complete new order supplied by the projector
   * @returns The ordered contributions of the new grouping
   */
  rebinding(children: readonly ChildContribution[]): OrderedContributions {
    return BranchContributions.from(children, this.__publishesTuples__);
  }

  /**
   * Visit children in the requested channel.
   * @param frontier - Channel to observe, or all fields
   */
  *fields(frontier: ChildFrontier = ChildFrontier.All): IterableIterator<ProjectedField> {
    for (const contribution of this.entries(frontier)) yield contribution.field;
  }

  /**
   * Read ordered contributions without binding rows in other discovery channels.
   * @param frontier - Channel to observe, or all entries
   */
  *entries(frontier: ChildFrontier = ChildFrontier.All): IterableIterator<ChildContribution> {
    if (frontier !== ChildFrontier.All && !this.has(frontier)) return;
    for (let ordinal = 0; ordinal < this.length; ordinal++) {
      const edited = this.__edits__.read(ordinal);
      if (frontier !== ChildFrontier.All) {
        const channels = edited
          ? readChildFrontier(edited.field, this.__publishesTuples__)
          : this.__frontierAt__(ordinal);
        if (!(channels & frontier)) continue;
      }
      const contribution = edited ?? this.__read__(ordinal);
      if (contribution) yield contribution;
    }
  }
}
