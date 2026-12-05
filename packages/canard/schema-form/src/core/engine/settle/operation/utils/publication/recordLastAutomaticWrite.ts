import type { AutomaticWriteKind } from '../../../types/operation';

/**
 * Record that a reaction wrote an address, keeping the map in the order of each address's last write.
 * Publication reads that order to find the reaction that covers a field last.
 * @param automaticWrites - Addresses this operation's reactions wrote, in the order of their last writes; changed in place
 * @param pointer - Address the reaction wrote
 * @param kind - Reaction that wrote it
 */
export function recordLastAutomaticWrite(
  automaticWrites: Map<string, AutomaticWriteKind>,
  pointer: string,
  kind: AutomaticWriteKind,
): void {
  automaticWrites.delete(pointer);
  automaticWrites.set(pointer, kind);
}
