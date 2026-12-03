import { mergeLineage } from './mergeLineage';
import type { Field, Lineage, Member } from './types';

/**
 * Propose a charge against the current layer's provisional budget ledger.
 * @param field - The reacting occurrence or the owner of a demanded place.
 * @param declaration - Identity shared by all occurrences of the authored rule.
 * @param read - Reads charges in this layer and the preceding admitted layers.
 * @param stage - Records a charge for admission of this whole layer.
 * @param inherited - Effective writes that also created this demand.
 * @param authoredPath - Declaration address, when several bindings have separate evaluation ordinals.
 * @returns Both budget coordinates and the ancestry carried by this charge.
 */
export function reactionCharge(
  field: Field,
  declaration: number,
  read: (key: string) => number | undefined,
  stage: Map<string, number>,
  inherited?: Lineage,
  authoredPath?: string,
) {
  const { instance, lineage } = field.slot;
  const authored =
    authoredPath === undefined ? undefined : 'declaration:' + authoredPath;
  const coordinate =
    (authored === undefined ? undefined : read(authored)) ?? declaration;
  if (authored !== undefined) stage.set(authored, coordinate);
  const key = instance + ':' + coordinate;
  const next: Lineage = new Map();
  mergeLineage(next, lineage);
  if (inherited) mergeLineage(next, inherited);
  const originKey = 'origin:' + key;
  const recorded = read(originKey);
  const inheritedOrigin = next.origins?.get(coordinate);
  const origin = Math.min(
    recorded ?? inheritedOrigin ?? instance,
    inheritedOrigin ?? recorded ?? instance,
  );
  const volumeKey = 'volume:' + origin + ':' + coordinate;
  const count = Math.max(read(key) ?? 0, next.get(coordinate) ?? 0) + 1;
  const volume = (read(volumeKey) ?? 0) + 1;
  stage.set(key, count);
  stage.set(originKey, origin);
  stage.set(volumeKey, volume);
  next.set(coordinate, count);
  (next.origins ??= new Map()).set(coordinate, origin);
  const member: Member = { path: field.path, instance, declaration };
  return { count, volumeKey, origin, member, lineage: next };
}
