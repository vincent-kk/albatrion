import type { InstanceId } from '../../../../../types/address';
import type { PageVersion } from '../../../checkpoint/PageVersion';

/** One encoded live address shares its existing page cell with its first position. */
type PublishedAddress = number | readonly [address: number, ordinal: number];
const ADDRESS_STRIDE = 0x4000000;

/** Sealed live addresses and their order positions in one page version. */
export class PublicationDirectory {
  /** 게시 멤버십 · packs common coordinates without narrowing larger safe ordinals. */
  static encode(address: number, ordinal: number): PublishedAddress {
    return address < ADDRESS_STRIDE && ordinal < ADDRESS_STRIDE
      ? address * ADDRESS_STRIDE + ordinal
      : [address, ordinal];
  }

  /** 게시 멤버십 · projects the row address through the legacy reader surface. */
  static address(entry: PublishedAddress | undefined): number | undefined {
    return typeof entry === 'number' ? Math.floor(entry / ADDRESS_STRIDE) : entry?.[0];
  }

  /** 게시 멤버십 · reads the first published position from the same cell. */
  static position(entry: PublishedAddress | undefined): number | undefined {
    return typeof entry === 'number' ? entry % ADDRESS_STRIDE : entry?.[1];
  }

  /** 게시 멤버십 · pins the same live pages for both coordinate readers. */
  constructor(readonly pages: PageVersion<PublishedAddress>) {}

  /** 게시 멤버십 · gives the last selected address for one live lifetime. */
  read(instance: InstanceId): number | undefined {
    return PublicationDirectory.address(this.pages.read(instance));
  }
}
