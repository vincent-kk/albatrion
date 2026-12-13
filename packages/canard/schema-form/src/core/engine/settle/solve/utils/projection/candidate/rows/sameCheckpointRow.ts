import type { CheckpointRow } from './CheckpointRow';

/**
 * Compare a kept row with the row just computed for the same address, member by member, for the
 * cutoff that keeps the kept row object. Relation and register cells are not members of this
 * equality: a write keeps them from the working row in both cases.
 * @param kept - The predecessor's row at the reserved address
 * @param computed - The row the current projection writes there
 * @returns Whether both rows carry the same installed source, geometry, flags and authored bindings
 */
export function sameCheckpointRow(kept: CheckpointRow, computed: CheckpointRow): boolean {
  return kept.source !== undefined && kept.source === computed.source &&
    kept.template === computed.template && kept.entry === computed.entry &&
    kept.ordinal === computed.ordinal &&
    kept.publicChildren === computed.publicChildren && kept.equationChildren === computed.equationChildren &&
    kept.flags === computed.flags && kept.alternate === computed.alternate &&
    kept.bindings === undefined && computed.bindings === undefined;
}
