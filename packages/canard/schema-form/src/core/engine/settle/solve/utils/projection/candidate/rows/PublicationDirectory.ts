import type { InstanceId } from '../../../../../types/address';
import type { PageVersion } from '../../../checkpoint/PageVersion';

/** One encoded live address shares its existing page cell with its first position. */
type PublishedAddress = number | readonly [address: number, ordinal: number];
const ADDRESS_STRIDE = 0x4000000;

/** Sealed live addresses and their order positions in one page version. */
export class PublicationDirectory {
  /**
   * Pack the selected address and first position in one cell.
   * @param address - Last selected occurrence row address
   * @param ordinal - First publication position of the lifetime
   * @returns A packed number when both coordinates fit, otherwise the exact pair.
   */
  static encode(address: number, ordinal: number): PublishedAddress {
    return address < ADDRESS_STRIDE && ordinal < ADDRESS_STRIDE
      ? address * ADDRESS_STRIDE + ordinal
      : [address, ordinal];
  }

  /**
   * Read the selected occurrence address from a publication cell.
   * @param entry - Encoded live cell or undefined
   * @returns The selected address or absence for an unoccupied cell.
   */
  static address(entry: PublishedAddress | undefined): number | undefined {
    return typeof entry === 'number' ? Math.floor(entry / ADDRESS_STRIDE) : entry?.[0];
  }

  /**
   * Read the first publication position from the same cell.
   * @param entry - Encoded live cell or undefined
   * @returns The position or absence for an unoccupied cell.
   */
  static position(entry: PublishedAddress | undefined): number | undefined {
    return typeof entry === 'number' ? entry % ADDRESS_STRIDE : entry?.[1];
  }

  /**
   * Pin the selected lifetime coordinates.
   * @param pages - Sealed lifetime cells of the selected checkpoint
   * @returns A read-only view over the shared position and address pages.
   */
  constructor(readonly pages: PageVersion<PublishedAddress>) {}

  /**
   * Resolve the last selected row for a published lifetime.
   * @param instance - Lifetime issued by Solve
   * @returns Its occurrence address or absence when the lifetime is not live.
   */
  read(instance: InstanceId): number | undefined {
    return PublicationDirectory.address(this.pages.read(instance));
  }
}
