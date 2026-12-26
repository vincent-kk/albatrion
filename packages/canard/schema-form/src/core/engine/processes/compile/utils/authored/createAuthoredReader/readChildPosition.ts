import { NODE_TYPE_VIRTUAL } from '@/schema-form/constants/fieldNodeTypes';
import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';
import { SCHEMA_GROUP } from '@/schema-form/core/engine/foundations/constants/schemaGroup';
import {
  SCHEMA_LIST_KEYWORDS,
  SCHEMA_MAP_KEYWORDS,
  SCHEMA_SINGLE_KEYWORDS,
} from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

/** What the keys of an authored object are: `names` holds one schema per name, `target` is an entry of `controls.fields`. */
export type AuthoredPosition =
  | 'schema'
  | 'names'
  | 'controls'
  | 'target'
  | 'options'
  | 'presentation';

/** Keys whose value holds settings of its own. The value of any other key belongs to the author and is not read. */
const CHILD_POSITIONS: Readonly<
  Record<Exclude<AuthoredPosition, 'names'>, ReadonlyMap<string, AuthoredPosition>>
> = {
  schema: new Map<string, AuthoredPosition>([
    ...[...SCHEMA_SINGLE_KEYWORDS, ...SCHEMA_LIST_KEYWORDS].map(
      (key) => [key, 'schema'] as const,
    ),
    ...SCHEMA_MAP_KEYWORDS.map((key) => [key, 'names'] as const),
    [SCHEMA_GROUP.controls, 'controls'],
    [SCHEMA_GROUP.options, 'options'],
    [SCHEMA_GROUP.presentation, 'presentation'],
  ]),
  controls: new Map([[CONTROL_KEY.fields, 'target']]),
  target: new Map([[SCHEMA_GROUP.controls, 'controls']]),
  options: new Map([[NODE_TYPE_VIRTUAL, 'names']]),
  presentation: new Map(),
};

/**
 * Tell which position the value of a key has. A list has the position of its elements.
 * @param position - Position of the object that holds the key
 * @param key - Authored key
 * @returns The position of the value, or undefined when the value is the author's data
 */
export const readChildPosition = (
  position: AuthoredPosition,
  key: string,
): AuthoredPosition | undefined =>
  position === 'names' ? 'schema' : CHILD_POSITIONS[position].get(key);
