import { NODE_STRATEGY_TERMINAL } from '@/schema-form/constants/fieldNodeStrategies';
import { NODE_TYPE_UNION } from '@/schema-form/constants/fieldNodeTypes';

import type { BlueprintNode } from '../../../../../../../structures/blueprint';
import type { readNodeType } from '../../../../../../../foundations/utils/nodeIdentity/readNodeType';

/** Retyped rows by the row they inherit and by what they say. */
const retyped = new WeakMap<BlueprintNode, Map<string, BlueprintNode>>();

/**
 * Give a row other type facts. The same row and facts give the same object, so a field keeps its row while the types that apply
 * stay the same.
 * @param row - The row
 * @param facts - Its kind, its schema type and whether it allows null
 * @returns The row itself when it says this already, else a frozen row that inherits it. A union that becomes
 *   another one without container routes of its own is a terminal that needs the sole layout.
 */
export function retypeRow(
  row: BlueprintNode,
  { kind, schemaType, isNullable }: Pick<BlueprintNode, keyof ReturnType<typeof readNodeType>>,
): BlueprintNode {
  if (row.schemaType === schemaType && row.isNullable === isNullable) return row;
  let variants = retyped.get(row);
  if (!variants) retyped.set(row, (variants = new Map()));
  const key = JSON.stringify([schemaType, isNullable]);
  const held = variants.get(key);
  if (held) return held;
  const canKeepStrategy = row.schemaType === schemaType || kind !== NODE_TYPE_UNION || row.hasUnionLayoutChildren;
  const variant: BlueprintNode = Object.freeze(Object.create(row, {
    kind: { value: kind },
    schemaType: { value: schemaType },
    strategyCapability: { value: canKeepStrategy ? row.strategyCapability : { kind: NODE_STRATEGY_TERMINAL, requiresSoleLayout: true } },
    isNullable: { value: isNullable },
  }));
  variants.set(key, variant);
  return variant;
}
