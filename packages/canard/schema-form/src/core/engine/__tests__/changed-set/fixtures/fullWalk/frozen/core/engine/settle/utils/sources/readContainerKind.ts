// Frozen for judge W from src/core/engine/settle/utils/sources/readContainerKind.ts at 544b08ba1.
import { isArray } from '@winglet/common-utils/filter';

import type { BlueprintNode } from '@/schema-form/core/engine/blueprint';
import type { ModelValue } from '@/schema-form/core/engine/settle/types/modelData';
import type { SolvedBaseline } from '@/schema-form/core/engine/settle/types/solvedState';
import type { FieldSource } from '@/schema-form/core/engine/settle/types/sourceState';
import { isPlainValueObject } from '../readings/isPlainValueObject';

/**
 * Resolve a container for path token binding when no compound working value exists.
 * @param template - Schema that permits the container when it is absent
 * @param source - Currently installed slot at this address
 * @param baseline - Solution at the beginning of the step
 * @param working - Earlier overlay or current output at the path
 * @returns Working container kind, when a compound write is possible
 */
export function readContainerKind(
  template: BlueprintNode,
  source: FieldSource,
  baseline: SolvedBaseline,
  working: ModelValue,
): 'object' | 'array' | undefined {
  if (isArray(working)) return 'array';
  if (isPlainValueObject(working)) return 'object';
  const types =
    source.instance === undefined
      ? undefined
      : baseline.fields.get(source.instance)?.types;
  if (types?.includes('array') && !types.includes('object')) return 'array';
  if (types?.includes('object') && !types.includes('array')) return 'object';
  if (source.rawContainer !== undefined) return source.rawContainer;
  if (template.kind === 'array' || template.kind === 'object')
    return template.kind;
  if (template.childEntries.length > 0) return 'object';
  if (template.item || template.prefixItems) return 'array';
  return undefined;
}
