import type { InstanceId } from '../../../../../types/address';
import type { FieldReading } from '../../../../../types/solvedState';
import type { FieldSource } from '../../../../../types/sourceState';
import { PageVersion } from '../../../checkpoint/PageVersion';
import { sameModelValue } from '../../../../../utils/readings/sameModelValue';
import type { Equation } from '../../../../types/equation';
import type { ProjectedField } from '../../../../types/projectedField';
import type { ReadVisitor } from '../../../graph/equationDependencies/indexEquationReads/visitEquationReads';
import type { FormulaCell, GateCell } from '../../../../types/checkpointRegister';
import type { DerivedResult } from '../../../../types/derivedResult';
import type { ChildContribution } from '../../recipes/projectionRecipe';
import { readDeclarationBinding } from '../../../selection/declarationBinding';
import { encodeOccurrenceTypes } from './encodeOccurrenceTypes';
import { CheckpointRow, OCCURRENCE_TYPE_SHIFT, OccurrenceFlag } from './CheckpointRow';
import type { CheckpointChildRange, CheckpointRange, GroupedCheckpointRange } from './CheckpointRow';
import { readCheckpointBindings } from './readCheckpointBindings';
import { readDecisionCell } from '../registers/readDecisionCell';
import { writeDecisionRange } from '../registers/writeDecisionRange';
import { matchesAuthoredCheckpointBindings } from './matchesAuthoredCheckpointBindings';
import { sameCandidateDeclaration } from './sameCandidateDeclaration';
import { CheckpointSlotBindings } from '../../../view/CheckpointSlotBindings';
import { BorrowedReadingRows } from '../../../view/BorrowedReadingRows';
import { ChildRangeAllocator } from './ChildRangeAllocator';
import { CheckpointSlots } from './CheckpointSlots';
import { CheckpointRadix } from './CheckpointRadix';
import { PreorderContributors } from './PreorderContributors';
import { PublicationDirectory } from './PublicationDirectory';
import type { PublicationDiscovery } from './PublicationDiscovery';
import { PublicationDraft } from './PublicationDraft';
import { PublicationOrder } from './PublicationOrder';
import { sameCheckpointSource } from '../sources/sameCheckpointSource';
import { readChildFrontier } from '../../discovery/childFrontier';
import type { CheckpointLineage } from './CheckpointLineage';
import { sameCheckpointLineage } from './utils/sameCheckpointLineage';
import { matchesStoredPublicationBindings } from './utils/matchesStoredPublicationBindings';
import type { CheckpointBranch } from '../children/CheckpointBranch';
import type { OrderedContributions } from '../../recipes/OrderedContributions';
import { CheckpointDemands } from './CheckpointDemands';
import type { DemandCell } from './CheckpointDemands';
import { indexChangedPublicationChildren } from './utils/indexChangedPublicationChildren';
import { samePublishedFormula } from './utils/samePublishedFormula';

/** A selected set of occurrence pages, with lookup and publication coordinates. */
export interface CheckpointVersion {
  /** Immutable occurrence directory. */
  readonly rows: PageVersion<CheckpointRow>;
  /** Ordered public and latent child entries. */
  readonly children: PageVersion<number>;
  /** Demand coordinates addressed by the rows, with paired reader and writer entries. */
  readonly demand: PageVersion<DemandCell>;
  /** Latest encountered row per typed slot, with alternates linked in the rows. */
  readonly slots: ReturnType<CheckpointSlots['finish']>;
  /** Pointer winners over the projected preorder prefix. */
  readonly pointers?: PreorderContributors<number>;
  /** Stable occurrence address of each current lifetime. */
  readonly live: PublicationDirectory;
  /** Live lifetimes in their first publication order. */
  readonly order: PublicationOrder;
  /** Count of distinct live readings. */
  readonly liveCount: number;
  /** First unused occurrence address in the directory. */
  readonly rowCount: number;
  /** First unused child entry in the directory. */
  readonly childCount: number;
  /** Vacant coordinates shared by selected child-directory versions. */
  readonly childGaps?: ReturnType<ChildRangeAllocator['seal']>['gaps'];
  /** First unused entry in the demand directory. */
  readonly demandCount: number;
  /** Register keys reached in this Solve, present only between discovery layouts. */
  readonly formulaChanges?: ReadonlySet<string>;
  /** Temporary journal shared only by the current Solve's discovery layouts. */
  readonly publicationDiscovery?: PublicationDiscovery;
}

/** Child positions reserved before the projector descends in ordinal order. */
interface ChildRangePosition {
  /** First address supplied by the parent branch. */
  readonly start: number;
  /** Number of positions in that branch. */
  readonly count: number;
}

/** A projection reserves its final address before visiting its children. */
interface ReservedOccurrence {
  /** Final ordinal in this layout. */
  readonly address: number;
  /** Most recent alternate at the same typed slot. */
  readonly alternate: number;
  /** Earlier row occupying the same ordinal, if present. */
  readonly predecessor: CheckpointRow | undefined;
}

/** Current slot heads and the ordered child ranges of one checkpoint. */
export class CheckpointRows {
  /** Membership and alignment share the candidate's slot lookup. */
  readonly bindings: CheckpointSlotBindings;
  /** Draft row directory shared until an occurrence address is written. */
  private readonly __rows__;
  /** Draft child occurrences in projector order. */
  private readonly __children__;
  /** Forward incidence ranges edited by the demand relation. */
  private readonly __demands__: CheckpointDemands;
  /** Solve-local lookup translating canonical pointers into the current occurrence addresses. */
  private readonly __pointers__: PreorderContributors<number>;
  /** Current slot heads. Alternate occurrences are linked from these heads. */
  private readonly __slots__: CheckpointSlots;
  /** Heads already reached by this layout; a second reservation can be an alternate. */
  private readonly __visitedSlots__: Map<string, number> | undefined;
  /** Earlier visited ordinals when the same slot has multiple occurrences. */
  private __alternateVisits__: Set<number> | undefined;
  /** Projection-local addresses, without a strong edge to a projected field. */
  private readonly __projected__ = new WeakMap<ProjectedField, number>();
  /** Formula registers reached by this Solve, including intermediate discovery layouts. */
  private readonly __formulaChanges__: Set<string>;
  /** Changed gate admissions indexed by their concrete occurrence address. */
  private readonly __gateChanges__: Set<number>;
  /** Decision keys changed by this draft's evaluated, refused, or withdrawn guards. */
  readonly changedPublicationGates: Set<string>;
  /** Candidate edits can replace a dormant or previously published address. */
  private readonly __publicationChanges__: Set<number>;
  /** Original publication geometry while discovery edits a separate candidate. */
  private readonly __publicationOrigin__: PublicationDiscovery['origin'] | undefined;
  /** Positions whose prior row no longer certifies a borrowed occurrence. */
  private __invalidatedPublication__: CheckpointRadix<number>;
  /** Indexed slot address of the currently selected occurrence of a lifetime. */
  private readonly __live__;
  /** First-publication rope and selected intervals of the preceding order. */
  private readonly __publication__: PublicationDraft;
  /** Next unassigned address in the occurrence directory. */
  private __rowCount__ = 0;
  /** Unoccupied coordinates available to the next child range. */
  private readonly __childAllocation__: ChildRangeAllocator;
  /** Discarded child spans remain readable until this projection closes. */
  private readonly __vacatedChildren__ = new Map<number, number>();

  /**
   * Open directories at the selected version or start them unoccupied on the first layout.
   * @param __previous__ - Sealed base with addresses shared by surviving occurrences
   */
  constructor(private readonly __previous__?: CheckpointVersion) {
    const discovery = __previous__?.publicationDiscovery;
    this.__publicationOrigin__ = discovery?.origin ?? __previous__;
    this.__rows__ = (__previous__?.rows ?? new PageVersion<CheckpointRow>()).edit();
    this.__formulaChanges__ = new Set(__previous__?.formulaChanges);
    this.__publicationChanges__ = discovery?.rows ?? new Set();
    this.__gateChanges__ = discovery?.decisions ?? new Set();
    this.changedPublicationGates = discovery?.gates ?? new Set();
    this.__invalidatedPublication__ = discovery?.ranks ?? new CheckpointRadix();
    this.__children__ = (__previous__?.children ?? new PageVersion<number>()).edit();
    this.__demands__ = new CheckpointDemands(__previous__?.demand, __previous__?.demandCount ?? 0);
    this.__live__ = (__previous__?.live.pages ?? new PageVersion<number>()).edit();
    this.__publication__ = new PublicationDraft(__previous__?.order);
    this.__pointers__ = new PreorderContributors(__previous__?.pointers);
    this.__rowCount__ = __previous__?.rowCount ?? 0;
    this.__childAllocation__ = new ChildRangeAllocator(__previous__ && {
      count: __previous__.childCount, gaps: __previous__.childGaps,
    });
    this.__slots__ = new CheckpointSlots(__previous__?.slots);
    this.__visitedSlots__ = __previous__ && new Map();
    this.bindings = new CheckpointSlotBindings(this.__slots__, this.__rows__,
      (instance) => this.hasReading(instance));
  }

  /**
   * Claim a row address before descending into the field's child ranges.
   * @param slot - Typed slot of the occurrence being visited
   * @returns Its row position and any predecessor at that position
   */
  reserve(slot: string): ReservedOccurrence {
    const preceding = (this.__visitedSlots__ ?? this.__slots__).get(slot);
    const predecessor = preceding === undefined ? this.__previous__?.slots.get(slot) : undefined;
    const address = predecessor ?? this.__rowCount__++;
    this.__slots__.set(slot, address);
    this.__visitedSlots__?.set(slot, address);
    if (preceding !== undefined && this.__visitedSlots__)
      (this.__alternateVisits__ ??= new Set()).add(preceding);
    return {
      address,
      alternate: preceding ?? -1,
      predecessor: predecessor === undefined ? undefined : this.__previous__?.rows.read(predecessor),
    };
  }

  /**
   * Register a candidate occurrence during projection.
   * @param field - Current occurrence being projected
   * @param source - Existing installed source for the address
   * @returns The assigned row address
   */
  record(
    field: ProjectedField,
    source: FieldSource | undefined,
    routes?: {
      readonly children?: readonly ChildContribution[];
      readonly placed?: ChildRangePosition;
      readonly isOpaque: boolean;
      readonly hasLatent: boolean;
      readonly position: ReservedOccurrence;
      readonly ordinal: number;
      readonly branch?: CheckpointBranch;
      readonly lineage?: CheckpointLineage;
      readonly replayed?: {
        readonly range: GroupedCheckpointRange;
        readonly changed: readonly number[];
        readonly contributions: OrderedContributions;
      };
    },
  ): number {
    const recorded = this.__projected__.get(field);
    if (recorded !== undefined) return recorded;
    const slot = field.source.slot;
    const { address, alternate, predecessor: previousRow } = routes?.position ?? this.reserve(slot);
    this.__projected__.set(field, address);
    const parentSlot = field.source.parentSlot;
    const ordinal = routes?.ordinal ?? field.rank.at(-1) ?? -1;
    this.__pointers__.enter();
    this.__pointers__.set(field.pointer, address, field.isLive);
    const authored = field.entry?.declarations ?? field.template.declarations;
    const declarations = field.declarations;
    const sameBinding = declarations.length === authored.length &&
      declarations.every((declaration, ordinal) => {
        const binding = readDeclarationBinding(declaration);
        return 'authored' in binding && authored[ordinal] === binding.authored;
      });
    const hasLatent = routes?.hasLatent ?? field.equationChildren !== undefined;
    const canBorrowScalar = !!source && field.isLive && !field.hasChildLayout && !hasLatent &&
      !field.isClosing && !field.terminalSource && !field.origin && !field.transition &&
      !field.opening && !field.openingLoad && !field.recursion &&
      source.storage === 'whole' &&
      (source.value === null || (typeof source.value !== 'object' && typeof source.value !== 'function')) &&
      Object.is(source.value, field.held) && Object.is(source.value, field.raw);
    const allSelected = field.selected.length === field.declarations.length &&
      field.selected.every((declaration, ordinal) => declaration === field.declarations[ordinal]);
    const flags =
      (field.isLive ? OccurrenceFlag.Live : 0) |
      (hasLatent ? OccurrenceFlag.AlternateChildren : 0) |
      (field.isClosing ? OccurrenceFlag.Closing : 0) |
      (field.isDormantLayout ? OccurrenceFlag.Dormant : 0) |
      (field.isSuppliedByFormula ? OccurrenceFlag.FormulaSupply : 0) |
      (canBorrowScalar ? OccurrenceFlag.ScalarReading : 0) |
      (allSelected ? OccurrenceFlag.AllDeclarations : 0) |
      (encodeOccurrenceTypes(field.types) << OCCURRENCE_TYPE_SHIFT);
    const routedChildren = routes?.children?.map(({ field }) => field);
    const publicChildren = routes ? (routes.isOpaque ? undefined : routedChildren) : field.children;
    const equationChildren = routes ? (routes.hasLatent ? routedChildren : undefined) : field.equationChildren;
    const replayed = routes?.replayed;
    const branch = routes?.branch;
    const publishesTuples = branch?.shape.isObjectBranch === true;
    const placed = routes?.placed && this.__closeRange__(routes.placed, branch);
    const sharedRange = replayed ? this.__patchRange__(replayed, branch) : placed;
    const publicRange = routes?.isOpaque
      ? 0
      : sharedRange ?? this.__recordChildren__(publicChildren, previousRow?.publicChildren, branch, publishesTuples);
    const equationRange = routes?.hasLatent && sharedRange
      ? sharedRange
      : this.__recordChildren__(equationChildren, previousRow?.equationChildren, branch, publishesTuples);
    if (previousRow && (previousRow.publicChildren || previousRow.equationChildren) &&
      !replayed && this.__previous__) {
      const keep = new Set<number>();
      this.__visitRange__(publicRange, this.__children__, (address) => keep.add(address));
      this.__visitRange__(equationRange, this.__children__, (address) => keep.add(address));
      const selected = this.__previous__;
      const discard = (address: number) => {
        if (!keep.has(address)) this.__withdraw__(address, selected);
      };
      this.__visitRange__(previousRow.publicChildren, selected.children, discard);
      this.__visitRange__(previousRow.equationChildren, selected.children, discard);
    }
    if (previousRow) {
      const { publicChildren: beforePublic, equationChildren: beforeEquation } = previousRow;
      this.__releaseChildRange__(beforePublic, publicRange, equationRange);
      this.__releaseChildRange__(beforeEquation, publicRange, equationRange, beforePublic);
    }
    if (previousRow && previousRow.source === source && source !== undefined &&
      previousRow.template === field.template &&
      previousRow.entry === field.entry && previousRow.ordinal === ordinal &&
      previousRow.publicChildren === publicRange && previousRow.equationChildren === equationRange &&
      (previousRow.flags & ~OccurrenceFlag.LocalReading) === flags &&
      previousRow.alternate === alternate &&
      (previousRow.bindings ? matchesStoredPublicationBindings(previousRow.bindings, declarations) : sameBinding) &&
      sameCheckpointLineage(previousRow.lineage, routes?.lineage))
      return address;
    const working = this.__rows__.read(address);
    if (this.__previous__) this.__invalidatePublication__(address);
    this.__rows__.write(address, new CheckpointRow(
      source ?? { slot, path: field.source.path, parentSlot }, field.template, field.entry, undefined, ordinal,
      sameBinding ? undefined : declarations.map(readDeclarationBinding),
      publicRange,
      equationRange,
      flags, working?.relation ?? 0, working?.registers, alternate, this.__rows__.cellOwner,
      undefined, undefined, undefined, routes?.lineage,
    ));
    return address;
  }

  /** Read the sealed predecessor being edited by this layout. */
  get predecessor(): CheckpointVersion | undefined {
    return this.__previous__;
  }

  /**
   * Align a native assembly with the selected occurrence's earlier child coordinates.
   * @param field - Reached owner of the current native assembly
   * @param length - Number of direct positions enclosed by that assembly
   * @returns The prior range aligned by the journal's changed binding coordinates.
   */
  readPublicationGroup(field: ProjectedField, length: number): GroupedCheckpointRange | undefined {
    const address = this.__projected__.get(field) ?? this.__slots__.get(field.source.slot);
    if (address === undefined) return undefined;
    const selected = this.__publicationOrigin__?.rows.read(address)?.group;
    const current = this.__rows__.read(address)?.group;
    return selected?.count === length && current?.count === length ? selected : undefined;
  }

  /**
   * Resolve reached row edits into direct child ranges before view traversal.
   * @returns Per-owner child ordinals that must be visited even when they publish no live row yet.
   */
  readChangedPublicationChildren(): ReadonlyMap<string, ReadonlySet<number>> {
    const prior = this.__publicationOrigin__;
    return prior
      ? indexChangedPublicationChildren(this.__publicationChanges__, [
          { row: (address) => prior.rows.read(address), slot: (key) => prior.slots.get(key) },
          { row: (address) => this.__rows__.read(address), slot: (key) => this.__slots__.get(key) },
        ])
      : new Map();
  }

  /**
   * Read the predecessor coordinates of edited keys and reached suppliers.
   * @param instances - Lifetimes with changed held comparison keys
   * @param reachedSlots - Recursive admissions and changed computation suppliers
   * @returns Sorted first-publication positions to split from otherwise unchanged runs.
   */
  readPublicationInvalidations(
    instances: Iterable<InstanceId>,
    reachedSlots: Iterable<string>,
  ): readonly number[] {
    const prior = this.__publicationOrigin__;
    if (!prior) return [];
    const positions = new Set<number>();
    for (const instance of instances) {
      const position = prior.order.position(instance);
      if (position !== undefined) positions.add(position);
    }
    for (const slot of reachedSlots) {
      const address = prior.slots.get(slot);
      const instance = address === undefined ? undefined : prior.rows.read(address)?.reading?.instance;
      const position = instance === undefined ? undefined : prior.order.position(instance);
      if (position !== undefined) positions.add(position);
    }
    for (const edits of [this.__gateChanges__, this.__publicationChanges__])
      for (const address of edits) {
        const instance = prior.rows.read(address)?.reading?.instance;
        const position = instance === undefined ? undefined : prior.order.position(instance);
        if (position !== undefined) positions.add(position);
      }
    return [...positions].sort((left, right) => left - right);
  }

  /**
   * Read the geometry witness of a lifetime from the selected publication.
   * @param instance - Lifetime of the current reached branch
   * @returns The original reading even if private discovery replaced the candidate row.
   */
  readPriorPublication(instance: InstanceId): FieldReading | undefined {
    const origin = this.__publicationOrigin__;
    const address = origin?.live.read(instance);
    return address === undefined ? undefined : origin?.rows.read(address)?.reading;
  }

  /** @returns Number of first live positions published by the current prefix. */
  get publicationCount(): number {
    return this.__publication__.count;
  }

  /**
   * Publish a certified live interval at its unchanged position.
   * @param start - First coordinate of the predecessor's interval
   * @param end - Exclusive end of the certified interval
   * @returns Whether the interval aligned and could be published through existing pages.
   */
  borrowPublication(start: number, end: number): boolean {
    if (start !== end) {
      const occupied = this.__invalidatedPublication__.through(String(end - 1).padStart(16, '0'));
      if (occupied !== undefined && occupied >= start) return false;
    }
    return this.__publication__.borrow(start, end);
  }

  /** @returns The writer for rebound payloads, detached from traversal state and prior versions. */
  openBorrowedReadings(): BorrowedReadingRows {
    return new BorrowedReadingRows(this.__rows__);
  }

  /**
   * Invalidate a candidate address before replacing or withdrawing its retained reading.
   * @param address - Concrete candidate row address in the selected coordinate space
   * @returns Nothing. Later publication checks can split or revisit the affected interval.
   */
  private __invalidatePublication__(address: number): void {
    this.__publicationChanges__.add(address);
    const previous = this.__publicationOrigin__;
    const instance = previous?.rows.read(address)?.reading?.instance;
    const position = instance === undefined ? undefined : previous?.order.position(instance);
    if (position !== undefined)
      this.__invalidatedPublication__ = this.__invalidatedPublication__.with(String(position).padStart(16, '0'), position);
  }

  /** Whether projection has supplied occurrence addresses for the current relation. */
  get hasOccurrences(): boolean {
    return this.__rowCount__ !== 0;
  }

  /** Number of assigned occurrence addresses, including withdrawn positions. */
  get rowCount(): number {
    return this.__rowCount__;
  }

  /** Read an addressed occurrence in the current working version. */
  readRow(address: number): CheckpointRow | undefined {
    return this.__rows__.read(address);
  }

  /**
   * Compare an occurrence with the preceding sealed candidate before reusing its demand bindings.
   * @param field - Reached current projection with its eager declarations
   * @param position - Layout address reserved before the current projection descended
   * @returns Whether the current and preceding graph-visible geometry agree
   */
  hasSameGeometry(field: ProjectedField, position: ReservedOccurrence, sharedChildren: boolean): boolean {
    const before = position.predecessor;
    const current = this.__rows__.read(position.address);
    if (!before || !current || before.template.kind !== current.template.kind ||
      (before.address.path !== current.address.path &&
        !sameModelValue(before.address.path, current.address.path, true)) ||
      (before.flags >> OCCURRENCE_TYPE_SHIFT) !== (current.flags >> OCCURRENCE_TYPE_SHIFT) ||
      (before.flags & OccurrenceFlag.AlternateChildren) !== (current.flags & OccurrenceFlag.AlternateChildren) ||
      (!sharedChildren && (!this.__sameRange__(before.publicChildren, current.publicChildren) ||
        !this.__sameRange__(before.equationChildren, current.equationChildren))))
      return false;
    if (matchesAuthoredCheckpointBindings(before, current, field)) return true;
    const bindings = readCheckpointBindings(before);
    return bindings.length === field.declarations.length && field.declarations.every((declaration, ordinal) =>
      sameCandidateDeclaration(bindings[ordinal], declaration));
  }

  /**
   * Match a selected reading to its typed occurrence and order it for the solved view.
   * @param field - Selected projection with current value and metadata
   * @param source - Installed source in the working version, if any
   * @param reading - Reading with an allocated lifetime
   */
  publish(
    field: ProjectedField,
    source: FieldSource | undefined,
    reading: FieldReading,
    hasLocalContext = false,
  ): void {
    const address = this.__projected__.get(field) ?? this.__slots__.get(field.source.slot) ?? this.record(field, source);
    const row = this.__rows__.read(address);
    if (!row) throw new Error('Missing checkpoint occurrence at publication');
    const cell = this.__live__.read(reading.instance);
    const wasPublished = this.hasReading(reading.instance);
    if (wasPublished && cell !== undefined && cell !== address) {
      const former = this.__rows__.read(cell);
      if (former) {
        const retired = former.completeReading(this.__rows__.cellOwner, former.source, undefined);
        if (retired !== former) this.__rows__.write(cell, retired);
      }
    }
    if (!wasPublished) this.__publication__.append(reading.instance);
    if (cell !== address) this.__live__.write(reading.instance, address);
    const published = row.completeReading(
      this.__rows__.cellOwner, source, reading, hasLocalContext, sameCheckpointSource(row, source),
    ).bindNativeInputs(this.__rows__.cellOwner, field.types, field.rank, field.source);
    if (published !== row) this.__rows__.write(address, published);
    this.bindings.releaseProvisional(field.source.slot, reading.instance);
  }

  /**
   * Bind native kind and rank exceptions from the selected root's assembled occurrences.
   * @param instance - Published lifetime of the observed native child
   * @param slot - Typed source slot of the original native child
   * @param types - Exact current native kinds array
   * @param rank - Exact placement of the reopened occurrence
   * @returns Nothing. The version keeps the reference on its published occurrence.
   */
  bindPublishedNativeInputs(
    instance: InstanceId, slot: FieldSource['slot'], types: FieldReading['types'], rank: FieldReading['rank'],
  ): void {
    const address = this.__live__.read(instance);
    if (address === undefined) return;
    const row = this.__rows__.read(address);
    if (!row?.reading || row.address.slot !== slot ||
      encodeOccurrenceTypes(row.reading.types) !== encodeOccurrenceTypes(types)) return;
    const bound = row.bindNativeInputs(this.__rows__.cellOwner, types, rank);
    if (bound !== row) this.__rows__.write(address, bound);
  }

  /**
   * Read one published lifetime while the view is being collected.
   * @param instance - Allocated lifetime
   * @returns Whether the view has selected this lifetime
   */
  hasReading(instance: InstanceId): boolean {
    return this.__publication__.has(instance);
  }

  /**
   * Check whether the predecessor row holds a context-independent local payload.
   * @param slot - Unchanged typed slot supplied by the proposed reading
   * @param reading - Borrowed predecessor payload
   * @returns Whether reuse can publish the same row in this version
   */
  canKeepReading(slot: string, reading: FieldReading): boolean {
    const address = this.__slots__.get(slot);
    const row = address === undefined ? undefined : this.__rows__.read(address);
    return row?.reading === reading && !!(row.flags & OccurrenceFlag.LocalReading);
  }

  /**
   * Look up a locally reusable reading in the predecessor's same live pages.
   * @param instance - Selected current lifetime, before publishing its new row
   */
  readPreviousLocalReading(instance: InstanceId): FieldReading | undefined {
    const address = this.__previous__?.live.read(instance);
    const row = address === undefined ? undefined : this.__previous__?.rows.read(address);
    return row && (row.flags & OccurrenceFlag.LocalReading) ? row.reading : undefined;
  }

  /**
   * Read the prior selected payload in its owning version.
   * @param instance - Lifetime that may be shared with the prior view
   * @returns The reading used to compare a prior attachment recipe.
   */
  readPreviousReading(instance: InstanceId): FieldReading | undefined {
    const address = this.__previous__?.live.read(instance);
    return address === undefined ? undefined : this.__previous__?.rows.read(address)?.reading;
  }

  /** @returns Lookup pinned to the selected predecessor's rows and publication cells alone. */
  pinPreviousReadings(): (instance: InstanceId) => FieldReading | undefined {
    const prior = this.__previous__;
    return (instance) => {
      const address = prior?.live.read(instance);
      return address === undefined ? undefined : prior?.rows.read(address)?.reading;
    };
  }

  /**
   * Read the installed source already resolved when projection reached this occurrence.
   * @param slot - Typed slot of the projected field
   */
  readInstalledSource(slot: string): FieldSource | undefined {
    const address = this.__slots__.get(slot);
    return address === undefined ? undefined : this.__rows__.read(address)?.source;
  }

  /**
   * Find the occurrence supplying this reader, including gates with virtual hosts.
   * @param equation - Bound reader in the current authored schedule
   * @returns Address in the same directory used by projection and publication
   */
  readerAddress(equation: Equation, precedingGate?: number): number {
    return (equation.kind === 'derived'
      ? this.__slots__.get(equation.rule.source.slot)
      : this.__pointers__.get(equation.rule.host) ?? precedingGate) ?? 0;
  }

  /**
   * Read prior formula readers at the same typed slot, including alternate rows.
   * @param slot - Formula's stable authored source coordinate
   */
  *priorReaders(slot: string): IterableIterator<number> {
    const previous = this.__previous__;
    if (!previous) return;
    let address = previous.slots.get(slot) ?? 0;
    while (address >= 0) {
      const row = previous.rows.read(address);
      if (!row) break;
      yield* this.__demands__.readers(row.relation);
      address = row.alternate;
    }
  }

  /**
   * Stage a forward incidence at its reading occurrence.
   * @param address - Current occurrence address
   * @param reader - Stable equation identifier
   * @param facts - Ordered canonical writer coordinates and consumed channels
   */
  recordDemands(address: number, reader: number, facts: readonly Parameters<ReadVisitor>[]): void {
    const row = this.__rows__.read(address);
    if (!row) throw new Error('Missing checkpoint occurrence for equation demand');
    const range = this.__demands__.append(address, row.relation, reader, facts);
    if (range !== undefined) {
      const connected = row.completeRelation(this.__rows__.cellOwner, range, row.registers);
      if (connected !== row) this.__rows__.write(address, connected);
    }
  }

  /**
   * Withdraw a previous reader while visiting its exact inverse registrations.
   * @param address - Occurrence that supplied the reader in the previous layout
   * @param reader - Stable equation identifier to retire
   * @param visit - Consumes the registration before its forward address is discarded
   */
  withdrawDemand(address: number, reader: number, visit: ReadVisitor): void {
    const row = this.__previous__?.rows.read(address);
    if (!row) return;
    this.__demands__.withdraw(address, row.relation, reader, visit);
  }

  /**
   * Read the working formula result at its typed slot.
   * @param slot - Current slot supplying the formula
   */
  readFormula(slot: string): FormulaCell | undefined {
    const address = this.__slots__.get(slot);
    return address === undefined ? undefined : this.__rows__.read(address)?.formula;
  }

  /** Read the predecessor's formula at the same concrete occurrence. */
  readPreviousFormula(address: number): FormulaCell | undefined {
    return this.__previous__?.rows.read(address)?.formula;
  }

  /**
   * Record a supplier reached by layout settlement even if its register remains absent.
   * @param slot - Typed slot whose equation was reached
   * @returns Nothing. The final prefix decides which facts changed.
   */
  noteFormulaCandidate(slot: string): void {
    this.__formulaChanges__.add(slot);
  }

  /**
   * Find final register changes without enumerating the inherited prefix.
   * @param computed - Complete prefix, including suppression at the final layout
   * @param selected - Checkpoint of the selected predecessor reading
   * @returns The typed slots whose published formula facts differ.
   */
  readChangedFormulas(
    computed: ReadonlyMap<string, DerivedResult>, selected: CheckpointVersion | undefined,
  ): readonly string[] {
    const changed: string[] = [];
    for (const slot of this.__formulaChanges__) {
      const address = selected?.slots.get(slot);
      const before = address === undefined ? undefined : selected?.rows.read(address)?.formula?.value;
      if (!samePublishedFormula(before, computed.get(slot))) changed.push(slot);
    }
    return changed;
  }

  /** Write the result that supplies this typed slot in the working layout. */
  writeFormula(slot: string, cell: FormulaCell | undefined): void {
    const address = this.__slots__.get(slot);
    if (address === undefined && cell) throw new Error('Missing formula row for ' + slot);
    if (address === undefined) return;
    const row = this.__rows__.read(address);
    if (!row || row.formula === cell) return;
    this.__formulaChanges__.add(slot);
    const { registers } = row;
    const connected = row.completeRelation(this.__rows__.cellOwner, row.relation,
      registers && 'decisions' in registers ? { ...registers, formula: cell } : cell);
    if (connected !== row) this.__rows__.write(address, connected);
  }

  /** Read one gate decision by its bound occurrence address and key. */
  readDecision(address: number, key: string): GateCell | undefined {
    return readDecisionCell(this.readRow(address)?.decisions, key);
  }

  /** Install or withdraw a decision without modifying the predecessor's range. */
  writeDecision(address: number, key: string, cell: GateCell | undefined): void {
    const row = this.__rows__.read(address);
    if (!row && cell) throw new Error('Missing gate host row for ' + key);
    if (!row) return;
    const previous = readDecisionCell(row.decisions, key);
    if (previous?.order === cell?.order && previous?.value === cell?.value &&
      previous?.proof === cell?.proof)
      return;
    if (previous?.value !== cell?.value) {
      this.__gateChanges__.add(address);
      this.changedPublicationGates.add(key);
    }
    const owner = this.__rows__.cellOwner;
    const { registers } = row;
    const privateRange = registers && 'decisions' in registers && registers.owner === owner
      ? registers : undefined;
    const decisions = writeDecisionRange(row.decisions, key, cell, privateRange !== undefined);
    const range = decisions ? privateRange?.decisions === decisions
      ? privateRange : { formula: row.formula, decisions, owner } : row.formula;
    const connected = row.completeRelation(owner, row.relation, range);
    if (connected !== row) this.__rows__.write(address, connected);
  }

  /**
   * Seal the view directory once all current reading positions are filled.
   * @returns Versioned occurrence directory and its ordered live address index
   */
  finish(publishesReadings = true): CheckpointVersion {
    const coordinates = this.finishCoordinates(publishesReadings);
    return { ...coordinates, rows: this.__rows__.seal() };
  }

  /**
   * Close the addressing directories while the private rows receive installed source references.
   * @param publishesReadings - Whether the current layout collected its final live order
   * @param retire - Observe only lifetimes that departed, in predecessor order
   * @param suppliedPrior - Entry liveness for a cold Solve with unclaimed input lifetimes
   * @returns Immutable coordinates for observation or a following discovery round
   */
  finishCoordinates(
    publishesReadings = true,
    retire?: (instance: InstanceId) => void,
    suppliedPrior?: ReadonlySet<InstanceId>,
  ): Omit<CheckpointVersion, 'rows'> {
    const formulaChanges = !publishesReadings && this.__formulaChanges__.size
      ? new Set(this.__formulaChanges__) : undefined;
    const origin = this.__publicationOrigin__;
    const publicationDiscovery = !publishesReadings && origin?.order.size
      ? {
          origin,
          rows: this.__publicationChanges__,
          decisions: this.__gateChanges__,
          gates: this.changedPublicationGates,
          ranks: this.__invalidatedPublication__,
        }
      : undefined;
    this.__formulaChanges__.clear();
    if (!publicationDiscovery) this.__gateChanges__.clear();
    if (!publicationDiscovery) {
      this.changedPublicationGates.clear();
      this.__publicationChanges__.clear();
      this.__invalidatedPublication__ = new CheckpointRadix<number>();
    }
    const { order, departed } = publishesReadings
      ? this.__publication__.finish()
      : { order: this.__previous__?.order ?? new PublicationOrder(), departed: [] };
    for (const instance of departed) {
      const address = this.__live__.read(instance);
      const row = address === undefined ? undefined : this.__rows__.read(address);
      if (address !== undefined && row?.reading?.instance === instance) {
        const retired = row.completeReading(this.__rows__.cellOwner, row.source, undefined);
        if (retired !== row) this.__rows__.write(address, retired);
      }
      this.__live__.write(instance, undefined);
      if (!suppliedPrior) retire?.(instance);
    }
    if (suppliedPrior && retire)
      for (const instance of suppliedPrior)
        if (order.position(instance) === undefined) retire(instance);
    const { pages: demand, count: demandCount } = this.__demands__.finish((address, range) => {
      const row = this.__rows__.read(address);
      if (row) {
        const connected = row.completeRelation(this.__rows__.cellOwner, range, row.registers);
        if (connected !== row) this.__rows__.write(address, connected);
      }
    });
    for (const [start, count] of this.__vacatedChildren__) {
      for (let offset = 0; offset < count; offset++) this.__children__.write(start + offset, undefined);
      this.__childAllocation__.release(start, count);
    }
    this.__vacatedChildren__.clear();
    const allocation = this.__childAllocation__.seal();
    return {
      children: this.__children__.seal(),
      demand,
      slots: this.__slots__.finish(),
      ...(!publishesReadings && { pointers: this.__pointers__.finish().snapshot() }),
      live: !publishesReadings && this.__publication__.count === 0 && this.__previous__
        ? this.__previous__.live : new PublicationDirectory(this.__live__.seal()),
      order,
      liveCount: order.size,
      rowCount: this.__rowCount__,
      childCount: allocation.count,
      childGaps: allocation.gaps,
      demandCount,
      ...(formulaChanges && { formulaChanges }),
      ...(publicationDiscovery && { publicationDiscovery }),
    };
  }

  /**
   * Reserve the addresses before the projector visits its child bindings.
   * @param count - Number of grouped typed positions
   * @param previous - Earlier range in the same owner and output channel
   * @returns Coordinates to fill during the ordinary projection visits
   */
  openChildRange(count: number, previous: CheckpointRange | undefined): ChildRangePosition {
    const previousCount = typeof previous === 'number' ? previous % 64 : previous?.count;
    const previousStart = typeof previous === 'number' ? Math.floor(previous / 64) : previous?.start;
    if (previousCount === count && previousStart !== undefined)
      return { start: previousStart, count };
    return { start: this.__childAllocation__.take(count), count };
  }

  /**
   * Fill one reserved position with its occurrence and discovery channels.
   * @param position - Final position in the child's ordered range
   * @param field - Occurrence already reached by projection
   * @param publishesTuples - Whether this grouping publishes virtual tuples
   */
  recordChild(position: number, field: ProjectedField, publishesTuples: boolean): void {
    const child = this.__projected__.get(field) ?? this.record(field, undefined);
    const cell = child * 64 + readChildFrontier(field, publishesTuples);
    if (cell !== this.__children__.read(position)) this.__children__.write(position, cell);
  }

  /**
   * Attach already projected children when a consumer supplied a complete field.
   * @param fields - Existing public or latent children
   * @param previous - Prior coordinates in this output channel
   * @param branch - Grouping proof when this span retains its bindings
   * @param publishesTuples - Whether this grouping publishes virtual tuples
   * @returns Ordered range or the shared zero-length sentinel
   */
  private __recordChildren__(
    fields: readonly ProjectedField[] | undefined,
    previous: CheckpointRange | undefined,
    branch: CheckpointBranch | undefined,
    publishesTuples: boolean,
  ): CheckpointChildRange {
    if (!fields?.length) return 0;
    const range = this.openChildRange(fields.length, previous);
    for (let ordinal = 0; ordinal < fields.length; ordinal++)
      this.recordChild(range.start + ordinal, fields[ordinal], publishesTuples);
    return this.__closeRange__(range, branch);
  }

  /**
   * Attach the grouping proof to its range, using an inline span for short ungrouped ranges.
   * @param range - Coordinates of the completed range
   * @param branch - Authored grouping proof, when known
   * @returns The completed ordered child range
   */
  private __closeRange__(range: ChildRangePosition, branch: CheckpointBranch | undefined): CheckpointChildRange {
    if (branch) return { ...range, branch };
    return range.start < 2 ** 23 && range.count < 64
      ? range.start * 64 + range.count : range;
  }

  /**
   * Patch only reached entries in the previously grouped branch.
   * @param replayed - Prior span and the ordinals edited in the current layout
   * @param branch - Current grouping proof when available
   * @returns Stable ordered coordinates for the next layout
   */
  private __patchRange__(
    replayed: { readonly range: GroupedCheckpointRange; readonly changed: readonly number[]; readonly contributions: OrderedContributions },
    branch: CheckpointBranch | undefined,
  ): GroupedCheckpointRange {
    for (const ordinal of replayed.changed) {
      const field = replayed.contributions.at(ordinal)?.field;
      if (!field) continue;
      this.recordChild(replayed.range.start + ordinal, field, replayed.range.branch.shape.isObjectBranch);
    }
    return branch && branch !== replayed.range.branch
      ? { ...replayed.range, branch } : replayed.range;
  }

  /**
   * Compare ordered child slots across the selected and reached page versions.
   * @param previous - Child range in the selected version
   * @param next - Corresponding range in the current projection
   * @returns Whether both ranges occupy the same ordered typed addresses
   */
  private __sameRange__(previous: CheckpointRange, next: CheckpointRange): boolean {
    if (previous === 0 && next === 0) return true;
    const oldCount = typeof previous === 'number' ? previous % 64 : previous.count;
    const newCount = typeof next === 'number' ? next % 64 : next.count;
    if (oldCount !== newCount) return false;
    const oldStart = typeof previous === 'number' ? Math.floor(previous / 64) : previous.start;
    const newStart = typeof next === 'number' ? Math.floor(next / 64) : next.start;
    for (let index = 0; index < oldCount; index++) {
      const oldEntry = this.__previous__?.children.read(oldStart + index);
      const newEntry = this.__children__.read(newStart + index);
      const oldAddress = oldEntry === undefined ? undefined : Math.floor(oldEntry / 64);
      const newAddress = newEntry === undefined ? undefined : Math.floor(newEntry / 64);
      if (oldAddress === newAddress) continue;
      if (oldAddress === undefined || newAddress === undefined ||
        this.__previous__?.rows.read(oldAddress)?.address.slot !== this.__rows__.read(newAddress)?.address.slot)
        return false;
    }
    return true;
  }

  /**
   * Enumerate concrete row addresses of an ordered child range.
   * @param range - Public or latent child span
   * @param entries - Directory supplying the range in its own version
   * @param visit - Receives existing row addresses
   */
  private __visitRange__(
    range: CheckpointRange,
    entries: Pick<PageVersion<number>, 'read'>,
    visit: (address: number) => void,
  ): void {
    const count = typeof range === 'number' ? range % 64 : range.count;
    const start = typeof range === 'number' ? Math.floor(range / 64) : range.start;
    for (let index = 0; index < count; index++) {
      const entry = entries.read(start + index);
      if (entry !== undefined) visit(Math.floor(entry / 64));
    }
  }

  /**
   * Return a previous child range once neither current channel owns its coordinates.
   * @param range - Previous public or latent child range
   * @param kept - Current ranges and any already released alias
   */
  private __releaseChildRange__(range: CheckpointRange, ...kept: CheckpointRange[]): void {
    const count = typeof range === 'number' ? range % 64 : range.count;
    if (!count) return;
    const start = typeof range === 'number' ? Math.floor(range / 64) : range.start;
    if (kept.some((span) => span !== 0 && (typeof span === 'number' ? Math.floor(span / 64) : span.start) === start)) return;
    this.__vacatedChildren__.set(start, count);
  }

  /**
   * Withdraw an earlier subtree until a reached replacement takes over.
   * @param address - Occurrence retired from the new layout
   * @param previous - Version providing the removed occurrence's descendants
   */
  private __withdraw__(address: number, previous: CheckpointVersion): void {
    const row = previous.rows.read(address);
    if (!row || !this.__rows__.read(address)) return;
    const { slot } = row.address;
    if (this.__visitedSlots__?.get(slot) === address || this.__alternateVisits__?.has(address))
      return;
    this.__invalidatePublication__(address);
    if (row.formula) this.noteFormulaCandidate(slot);
    this.__rows__.write(address, undefined);
    if (this.__slots__.get(slot) === address)
      this.__slots__.set(slot, row.alternate >= 0 ? row.alternate : undefined);
    const withdraw = (child: number) => this.__withdraw__(child, previous);
    this.__visitRange__(row.publicChildren, previous.children, withdraw);
    this.__visitRange__(row.equationChildren, previous.children, withdraw);
    this.__releaseChildRange__(row.publicChildren);
    this.__releaseChildRange__(row.equationChildren, row.publicChildren);
  }
}
