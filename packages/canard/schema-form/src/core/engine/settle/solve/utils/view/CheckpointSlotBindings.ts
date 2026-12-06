import type { InstanceId } from '../../../types/address';
import type { FieldSource } from '../../../types/sourceState';
import type { PageEditor } from '../checkpoint/PageEditor';
import type { PageVersion } from '../checkpoint/PageVersion';
import { SlotBindings } from '../../../utils/sources/SlotBindings';
import type { CheckpointRow } from '../projection/candidate/rows/CheckpointRow';
import { OccurrenceFlag } from '../projection/candidate/rows/CheckpointRow';
import { PreorderContributors } from '../projection/candidate/rows/PreorderContributors';
import { sameCheckpointSource } from '../projection/candidate/sources/sameCheckpointSource';

/** Resolve settled lifetimes through their row, with provisional allocations held until publication. */
export class CheckpointSlotBindings extends SlotBindings {
  /** Row version pinned by the selected view. */
  declare private __selectedRows__: PageVersion<CheckpointRow> | undefined;
  /** Dormant identities and their release points in the visible preorder prefix. */
  private __provisionalBindings__: PreorderContributors<InstanceId | undefined> | undefined;

  /**
   * Use the projector's address index for selected source bindings.
   * @param __slots__ - Typed slot heads authored by the current projection
   * @param __rows__ - Occurrence directory also used by the reading view
   */
  constructor(
    private readonly __slots__: Pick<ReadonlyMap<string, number>, 'get'>,
    private readonly __rows__: PageEditor<CheckpointRow>,
    private __hasPublished__?: (instance: InstanceId) => boolean,
  ) {
    super();
    Object.defineProperty(this, '__selectedRows__', { writable: true });
  }

  /**
   * Find the lifetime currently aligned with the slot.
   * @param slot - Stable typed source binding
   * @returns An allocated lifetime, including a provisional allocation
   */
  get(slot: string): InstanceId | undefined {
    return this.__readProvisional__(slot) ?? this.__selected__(slot)?.row.reading?.instance;
  }

  /**
   * Read the authoritative binding of a selected or provisional occurrence.
   * @param slot - Stable typed source binding
   * @returns The reusable source, when it belongs to this lifetime
   */
  readSource(slot: string): FieldSource | undefined {
    const provisional = this.__readProvisional__(slot);
    if (provisional !== undefined) return super.readSource(slot);
    const row = this.__selected__(slot)?.row;
    return row?.source?.instance === row?.reading?.instance ? row?.source : undefined;
  }

  /**
   * Complete the slot's source attachment without changing published reading identity.
   * @param slot - Source address being installed
   * @param source - Installed source, or a withdrawal
   * @returns Whether a consumed channel still needs to reach the next projector
   */
  installSource(slot: string, source: FieldSource | undefined): boolean {
    const selected = this.__selected__(slot);
    if (!selected) {
      const provisional = this.__readProvisional__(slot);
      if (provisional !== undefined) super.set(slot, provisional, source);
      return true;
    }
    const { address, row } = selected;
    const next = source?.instance === row.reading?.instance ? source : undefined;
    if (next === row.source)
      return (row.flags & OccurrenceFlag.RequiresProjection) !== 0;
    const updated = row.completeReading(
      this.__rows__.cellOwner, next, row.reading, undefined, sameCheckpointSource(row, next),
    );
    if (updated !== row) this.__rows__.write(address, updated);
    this.__selectedRows__ = undefined;
    return (updated.flags & OccurrenceFlag.RequiresProjection) !== 0;
  }

  /**
   * Drop the provisional entry now reachable through the live row.
   * @param slot - Selected binding in the new view
   * @param instance - Lifetime copied into the row's reading
   */
  releaseProvisional(slot: string, instance: InstanceId): void {
    super.retire(slot, instance);
    if (this.__provisionalBindings__?.get(slot) === instance)
      this.__provisionalBindings__.set(slot, undefined);
  }

  /**
   * Reuse the immutable positions of the preceding provisional lookup.
   * @param previous - Binding directory of the selected predecessor
   * @returns The current prefix editor to advance alongside path contributions.
   */
  openProvisionalBindings(previous: Pick<SlotBindings, 'get'> | undefined): PreorderContributors<InstanceId | undefined> {
    return this.__provisionalBindings__ = new PreorderContributors(
      previous instanceof CheckpointSlotBindings ? previous.__provisionalBindings__ : undefined,
    );
  }

  /**
   * Withdraw a provisional identity whose source no longer belongs to this layout.
   * @param slot - Canonical address of the retired source
   * @param instance - Retired lifetime selected by the commit
   * @returns Nothing. A replacement at the address survives.
   */
  retire(slot: string, instance: InstanceId): void {
    super.retire(slot, instance);
    if (this.__provisionalBindings__?.get(slot) === instance)
      this.__provisionalBindings__.withdraw(slot);
  }

  /** Release the collection-local liveness check after publication has filled the rows. */
  finishReadings(): void {
    this.__hasPublished__ = undefined;
  }

  /**
   * Read the current payload while installation can still attach its source.
   * @param address - Selected live occurrence address from the completed view
   */
  readRow(address: number): CheckpointRow | undefined {
    return this.__rows__.read(address);
  }

  /** Seal once a successor needs an immutable predecessor. */
  get selectedRows(): PageVersion<CheckpointRow> {
    return this.__selectedRows__ ??= this.__rows__.seal();
  }

  /**
   * @param slot - Exact canonical typed address
   * @returns The installed provisional source identity or its visible dormant claim.
   */
  private __readProvisional__(slot: string): InstanceId | undefined {
    return super.get(slot) ?? this.__provisionalBindings__?.get(slot);
  }

  /**
   * Find the live winner among occurrences that share a typed slot.
   * @param slot - Slot used by the working source store
   * @returns Row and address of the live occurrence, if any
   */
  private __selected__(slot: string): { address: number; row: CheckpointRow } | undefined {
    let address = this.__slots__.get(slot);
    while (address !== undefined && address >= 0) {
      const row = this.__rows__.read(address);
      if (!row) return undefined;
      if (row.reading && (this.__hasPublished__?.(row.reading.instance) ?? true))
        return { address, row };
      address = row.alternate;
    }
    return undefined;
  }
}
