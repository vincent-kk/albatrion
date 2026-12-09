import type { InstanceId } from '../../../../../types/address';
import type { FieldReading } from '../../../../../types/solvedState';
import type { FieldSource } from '../../../../../types/sourceState';
import { PageVersion } from '../../../checkpoint/PageVersion';
import { sameModelValue } from '../../../../../utils/readings/sameModelValue';
import type { Equation } from '../../../../types/equation';
import type { ProjectedField } from '../../../../types/projectedField';
import type { SolveJournalDraft } from '../../../../types/projectionState';
import { journalPublication } from './journalPublication';
import { type LivePublications, closeLiveOrder } from './closeLiveOrder';
import { type ReachedOccurrence, collectAsked } from './collectAsked';
import { comparePosition } from '../../../../../utils/order/comparePosition';
import { mergeInRankOrder } from '../../../../../utils/order/mergeInRankOrder';
import type { FieldContributor } from '../../../view/mergeFieldResults';
import type { ReadVisitor } from '../../../graph/equationDependencies/indexEquationReads/visitEquationReads';
import type { FormulaCell, GateCell } from '../../../../types/checkpointRegister';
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
import { CheckpointSlots } from './CheckpointSlots';
import { sameCheckpointSource } from '../sources/sameCheckpointSource';
import { readChildFrontier } from '../../discovery/childFrontier';
import type { CheckpointBranch } from '../children/CheckpointBranch';
import type { OrderedContributions } from '../../recipes/OrderedContributions';
import { CheckpointDemands } from './CheckpointDemands';
import type { DemandCell } from './CheckpointDemands';

/** A selected set of occurrence pages, with lookup and publication coordinates. */
export interface CheckpointVersion {
  /** Immutable occurrence directory. */
  readonly rows: PageVersion<CheckpointRow>;
  /** Ordered public and latent child entries. */
  readonly children: PageVersion<number>;
  /** Demand coordinates addressed by the rows, with paired reader and writer entries. */
  readonly demand: PageVersion<DemandCell>;
  /** Latest encountered row per typed slot, with alternates linked in the rows. */
  readonly slots: ReadonlyMap<string, number>;
  /** Selected row ordinal of each current lifetime. */
  readonly live: PageVersion<number>;
  /** Live lifetimes in their first publication order. */
  readonly order: PageVersion<InstanceId>;
  /** Count of distinct live readings. */
  readonly liveCount: number;
  /** The live order restricted to lifetimes whose result contributes to a list beyond its reading. */
  readonly contributors: readonly FieldContributor[];
  /** First unused occurrence address in the directory. */
  readonly rowCount: number;
  /** First unused child entry in the directory. */
  readonly childCount: number;
  /** First unused entry in the demand directory. */
  readonly demandCount: number;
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

/** What the view's walk hands the directory it closes. */
export interface ViewWalk {
  /** The preceding committed view's readings; absent when nothing is held in this Solve. */
  readonly held: ReadonlyMap<InstanceId, FieldReading> | undefined;
  /** The preceding committed view's slot lookup. */
  readonly previousSlots: { get(slot: string): InstanceId | undefined } | undefined;
  /** The occurrences the walk reaches, appended in walk order while something is held. */
  readonly reached: readonly ReachedOccurrence[];
  /** Lifetimes this pass publishes whose result contributes to a list beyond its reading, in rank order. */
  readonly contributors: readonly FieldContributor[];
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
  private readonly __pointers__ = new Map<string, number>();
  /** Current slot heads. Alternate occurrences are linked from these heads. */
  private readonly __slots__: CheckpointSlots;
  /** Heads already reached by this layout; a second reservation can be an alternate. */
  private readonly __visitedSlots__: Map<string, number> | undefined;
  /** Earlier visited ordinals when the same slot has multiple occurrences. */
  private __alternateVisits__: Set<number> | undefined;
  /** Projection-local addresses, without a strong edge to a projected field. */
  private readonly __projected__ = new WeakMap<ProjectedField, number>();
  /** Indexed slot address of the currently selected occurrence of a lifetime. */
  private readonly __live__;
  /** First observation of each lifetime in publication order. */
  private readonly __order__;
  /** Lifetimes actually published by this layout, independent of earlier liveness. */
  private readonly __published__ = new Set<InstanceId>();
  /** First publications that enter the live order or change their rank, in walk order. */
  private readonly __publications__: LivePublications = { instances: [], pointers: [], ranks: [], isEntered: [] };
  /** The close's second set: the lifetimes live in the preceding view, whatever this directory opened on. */
  private __previouslyLive__: ReadonlySet<InstanceId> | undefined;
  /** What the view's walk hands the close. */
  private __walk__: ViewWalk | undefined;
  /** Lifetimes of the second set this layout published. */
  private __publishedPreviouslyLive__ = 0;
  /** Lifetimes the close retired, in the opened order. */
  private __departed__: readonly InstanceId[] = [];
  /** Whether the close left a lifetime of the second set neither published nor live. */
  private __retiresPreviouslyLive__ = false;
  /** Next unassigned address in the occurrence directory. */
  private __rowCount__ = 0;
  /** Next unassigned address in the child range directory. */
  private __childCount__ = 0;

  /**
   * Open directories at the selected version or start them unoccupied on the first layout.
   * @param __previous__ - Sealed base with addresses shared by surviving occurrences
   * @param __journal__ - Receives the lifetimes this directory's publication enters, moves and retires
   * @param __opened__ - The directory the Solve opened on, whose rows still carry the readings of
   * the lifetimes the close retires; an earlier layout of the Solve may have re-recorded those rows
   * in `__previous__` without their reading
   */
  constructor(
    private readonly __previous__?: CheckpointVersion,
    private readonly __journal__?: SolveJournalDraft,
    private readonly __opened__: CheckpointVersion | undefined = __previous__,
  ) {
    this.__rows__ = (__previous__?.rows ?? new PageVersion<CheckpointRow>()).edit();
    this.__children__ = (__previous__?.children ?? new PageVersion<number>()).edit();
    this.__demands__ = new CheckpointDemands(__previous__?.demand, __previous__?.demandCount ?? 0);
    this.__live__ = (__previous__?.live ?? new PageVersion<number>()).edit();
    this.__order__ = (__previous__?.order ?? new PageVersion<InstanceId>()).edit();
    this.__rowCount__ = __previous__?.rowCount ?? 0;
    this.__childCount__ = __previous__?.childCount ?? 0;
    this.__slots__ = new CheckpointSlots(__previous__?.slots);
    this.__visitedSlots__ = __previous__ && new Map();
    this.bindings = new CheckpointSlotBindings(this.__slots__, this.__rows__,
      (instance) => this.__published__.has(instance));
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
    if (field.isLive || !this.__pointers__.has(field.pointer))
      this.__pointers__.set(field.pointer, address);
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
    if (previousRow && previousRow.source === source && source !== undefined &&
      previousRow.template === field.template &&
      previousRow.entry === field.entry && previousRow.ordinal === ordinal &&
      previousRow.publicChildren === publicRange && previousRow.equationChildren === equationRange &&
      previousRow.flags === flags &&
      previousRow.alternate === alternate && sameBinding &&
      previousRow.bindings === undefined) return address;
    const working = this.__rows__.read(address);
    this.__rows__.write(address, new CheckpointRow(
      source ?? { slot, path: field.source.path, parentSlot }, field.template, field.entry, undefined, ordinal,
      sameBinding ? undefined : declarations.map(readDeclarationBinding),
      publicRange,
      equationRange,
      flags, working?.relation ?? 0, working?.registers, alternate, this.__rows__.cellOwner,
    ));
    return address;
  }

  /** Read the sealed predecessor being edited by this layout. */
  get predecessor(): CheckpointVersion | undefined {
    return this.__previous__;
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
  ): void {
    const address = this.__projected__.get(field) ?? this.__slots__.get(field.source.slot) ?? this.record(field, source);
    const row = this.__rows__.read(address);
    if (!row) throw new Error('Missing checkpoint occurrence at publication');
    const previous = this.__published__.has(reading.instance) ? this.__live__.read(reading.instance) : undefined;
    if (previous !== undefined && previous !== address) {
      const former = this.__rows__.read(previous);
      if (former) {
        const retired = former.completeReading(this.__rows__.cellOwner, former.source, undefined);
        if (retired !== former) this.__rows__.write(previous, retired);
      }
    }
    if (previous === undefined) {
      this.__published__.add(reading.instance);
      if (this.__previouslyLive__?.has(reading.instance)) this.__publishedPreviouslyLive__++;
      const isEntered = this.__live__.read(reading.instance) === undefined;
      if (isEntered || !this.__hasOpenedRank__(reading)) {
        const publications = this.__publications__;
        publications.instances.push(reading.instance);
        publications.pointers.push(field.pointer);
        publications.ranks.push(reading.rank);
        publications.isEntered.push(isEntered);
      }
    }
    if (this.__live__.read(reading.instance) !== address)
      this.__live__.write(reading.instance, address);
    const published = row.completeReading(
      this.__rows__.cellOwner, source, reading, sameCheckpointSource(row, source),
    );
    if (published !== row) this.__rows__.write(address, published);
    this.bindings.releaseProvisional(field.source.slot, reading.instance);
  }

  /**
   * Read one published lifetime while the view is being collected.
   * @param instance - Allocated lifetime
   * @returns Whether the view has selected this lifetime
   */
  hasReading(instance: InstanceId): boolean {
    return this.__published__.has(instance);
  }

  /**
   * Open the view's publication: name the close's second set (the lifetimes live in the preceding
   * view) and the walk whose reached occurrences decide which lifetimes the close asks about.
   * @param previouslyLive - The Solve input's previously live lifetimes
   * @param walk - The preceding committed view and what the view's walk reaches and contributes
   */
  openView(previouslyLive: ReadonlySet<InstanceId>, walk: ViewWalk): void {
    this.__previouslyLive__ = previouslyLive;
    this.__walk__ = walk;
  }

  /** The journal this directory records into; absent where a caller solves without one. */
  get journal(): SolveJournalDraft | undefined {
    return this.__journal__;
  }

  /** Whether the close left a lifetime of the second set neither published nor live; read after the close. */
  get retiresPreviouslyLive(): boolean {
    return this.__retiresPreviouslyLive__;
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

  /** Write the result that supplies this typed slot in the working layout. */
  writeFormula(slot: string, cell: FormulaCell | undefined): void {
    const address = this.__slots__.get(slot);
    if (address === undefined && cell) throw new Error('Missing formula row for ' + slot);
    if (address === undefined) return;
    const row = this.__rows__.read(address);
    if (!row || row.formula === cell) return;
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
   * @returns Immutable coordinates for observation or a following discovery round
   */
  finishCoordinates(publishesReadings = true): Omit<CheckpointVersion, 'rows'> {
    const previous = this.__previous__;
    const liveCount = publishesReadings ? this.__closeOrder__() : previous?.liveCount ?? 0;
    const { pages: demand, count: demandCount } = this.__demands__.finish((address, range) => {
      const row = this.__rows__.read(address);
      if (row) {
        const connected = row.completeRelation(this.__rows__.cellOwner, range, row.registers);
        if (connected !== row) this.__rows__.write(address, connected);
      }
    });
    return {
      children: this.__children__.seal(),
      demand,
      slots: this.__slots__.finish(),
      live: this.__live__.seal(),
      order: this.__order__.seal(),
      liveCount,
      contributors: publishesReadings ? this.__closeContributors__() : previous?.contributors ?? [],
      rowCount: this.__rowCount__,
      childCount: this.__childCount__,
      demandCount,
    };
  }

  /**
   * Close the live order: retire the lifetimes the walk asked about and did not publish, then merge
   * the order from its first changed position.
   * @returns The number of live lifetimes
   */
  private __closeOrder__(): number {
    const opened = this.__opened__;
    const walk = this.__walk__;
    const isPublished = (instance: InstanceId) => this.__published__.has(instance);
    const asked = collectAsked({
      opened,
      held: walk?.held,
      previousSlots: walk?.previousSlots,
      reached: walk?.reached ?? [],
      isPublished,
      readRank: (instance) => this.__readOpenedRank__(instance),
    });
    const departed: [InstanceId, number][] = [];
    for (const [instance, ordinal] of asked)
      if (ordinal !== undefined && !isPublished(instance)) departed.push([instance, ordinal]);
    departed.sort((left, right) => left[1] - right[1]);
    this.__departed__ = departed.map(([instance]) => instance);
    const removed = new Set<InstanceId>();
    for (const [instance] of departed) {
      removed.add(instance);
      this.__retire__(instance);
    }
    const { instances, isEntered } = this.__publications__;
    for (let index = 0; index < instances.length; index++) if (!isEntered[index]) removed.add(instances[index]);
    const liveCount = closeLiveOrder(opened, this.__order__, this.__publications__, removed, {
      readRank: (instance) => this.__readOpenedRank__(instance),
      readPointer: (instance) => {
        const address = this.__live__.read(instance);
        const reading = address === undefined ? undefined : this.__rows__.read(address)?.reading;
        if (!reading) throw new Error(`Live lifetime ${instance} has no reading at the close`);
        return reading.context.dataPath;
      },
      journal: (pointer, isEntered) => {
        if (this.__journal__) journalPublication(this.__journal__, pointer, isEntered);
      },
    });
    // Every live lifetime this pass did not publish is kept, and a kept lifetime is one of the
    // preceding view's, so the second set is whole exactly when its published and kept ones fill it.
    this.__retiresPreviouslyLive__ = (this.__previouslyLive__?.size ?? 0) >
      this.__publishedPreviouslyLive__ + liveCount - this.__published__.size;
    return liveCount;
  }

  /**
   * Close the contributor order after the live order: the opened contributors that neither departed
   * nor were published again, merged in rank order with this pass's contributors.
   * @returns The contributor order of the closed directory
   */
  private __closeContributors__(): FieldContributor[] {
    const contributors: FieldContributor[] = [];
    const departed = new Set(this.__departed__);
    const reached = this.__walk__?.contributors ?? [];
    mergeInRankOrder(this.__opened__?.contributors ?? [], (contributor) =>
      departed.has(contributor.instance) || this.__published__.has(contributor.instance) ? undefined : contributor.rank,
    reached.map(({ rank }) => rank), {
      held: (contributor) => contributors.push(contributor),
      reached: (index) => contributors.push(reached[index]),
    });
    return contributors;
  }

  /**
   * Read the rank a lifetime of the opened directory has there: from the reading the preceding view
   * holds for it, else from the opened row.
   * @param instance - A lifetime live in the directory the Solve opened on
   * @throws Error when neither holds a reading for it
   */
  private __readOpenedRank__(instance: InstanceId): readonly number[] {
    const held = this.__walk__?.held?.get(instance);
    if (held) return held.rank;
    const opened = this.__opened__;
    const address = opened?.live.read(instance);
    const reading = address === undefined ? undefined : opened?.rows.read(address)?.reading;
    if (!reading) throw new Error(`Live lifetime ${instance} has no reading in the opened directory`);
    return reading.rank;
  }

  /**
   * Whether a publication keeps the rank its lifetime has in the opened directory, so that it leaves
   * the live order as it is.
   * @param reading - The published reading of a lifetime live in the opened directory
   */
  private __hasOpenedRank__(reading: FieldReading): boolean {
    const held = this.__walk__?.held?.get(reading.instance);
    return held === reading || comparePosition(held?.rank ?? this.__readOpenedRank__(reading.instance), reading.rank) === 0;
  }

  /**
   * Retire a lifetime the close asked about and nobody published: journal its departure by the
   * pointer the opened directory gives it, clear its row's reading and its live address.
   * @param instance - A lifetime of the order this directory opened on
   */
  private __retire__(instance: InstanceId): void {
    const address = this.__live__.read(instance);
    const opened = this.__opened__?.live.read(instance);
    const departed = opened === undefined ? undefined : this.__opened__?.rows.read(opened)?.reading;
    if (departed?.instance === instance) this.__journal__?.departed.add(departed.context.dataPath);
    const row = address === undefined ? undefined : this.__rows__.read(address);
    if (address !== undefined && row?.reading?.instance === instance) {
      const retired = row.completeReading(this.__rows__.cellOwner, row.source, undefined);
      if (retired !== row) this.__rows__.write(address, retired);
    }
    this.__live__.write(instance, undefined);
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
    const start = this.__childCount__;
    this.__childCount__ += count;
    return { start, count };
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
    this.__rows__.write(address, undefined);
    if (this.__slots__.get(slot) === address)
      this.__slots__.set(slot, row.alternate >= 0 ? row.alternate : undefined);
    const withdraw = (child: number) => this.__withdraw__(child, previous);
    this.__visitRange__(row.publicChildren, previous.children, withdraw);
    this.__visitRange__(row.equationChildren, previous.children, withdraw);
  }
}
