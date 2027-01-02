import {
  SCHEMA_TYPE_ARRAY,
  SCHEMA_TYPE_NULL,
  SCHEMA_TYPE_OBJECT,
} from '@/schema-form/constants/jsonSchemaTypes';

import type { Kind } from '../../types/graphInput';
import { hasSeveralPlaces } from './hasSeveralPlaces';

/**
 * Divide the kinds of one node into those of its places: the object, the list and the value without children each have their own, and the
 * value chooses among them. Null belongs to every place.
 * @param kinds - The kinds of the node.
 * @returns A list for each place; the same kinds as the only one where the node has no container beside another kind.
 */
export function listNodeKinds(kinds: readonly Kind[]): readonly (readonly Kind[])[] {
  if (!hasSeveralPlaces(kinds)) return [kinds];
  const isScalar = (kind: Kind) =>
    kind !== SCHEMA_TYPE_NULL && kind !== SCHEMA_TYPE_OBJECT && kind !== SCHEMA_TYPE_ARRAY;
  const places = [
    kinds.filter((kind) => kind === SCHEMA_TYPE_OBJECT),
    kinds.filter((kind) => kind === SCHEMA_TYPE_ARRAY),
    kinds.filter(isScalar),
  ].filter((place) => place.length > 0);
  return kinds.includes(SCHEMA_TYPE_NULL)
    ? places.map((place) => [...place, SCHEMA_TYPE_NULL])
    : places;
}
