import type { InstanceId } from '../../../../../types/address';
import type { PageVersion } from '../../../checkpoint/PageVersion';

/** Stable live row addresses, independent of edits to their publication order. */
export class PublicationDirectory {
  /** @param pages - Sealed row addresses of the currently published lifetimes. */
  constructor(readonly pages: PageVersion<number>) {}

  /**
   * Resolve the selected occurrence row of a live lifetime.
   * @param instance - Lifetime issued by Solve
   * @returns Its selected row address, or absence when withdrawn.
   */
  read(instance: InstanceId): number | undefined {
    return this.pages.read(instance);
  }
}
