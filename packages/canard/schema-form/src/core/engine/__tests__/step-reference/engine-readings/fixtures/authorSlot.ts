import type { Schema } from '../../types';

type Placement = 'own' | 'parent-fixed' | 'parent-gated' | 'field-allOf';
type Position = 'property' | 'items' | 'prefixItems' | 'root';

/**
 * Author the entries in their own field or in the ordered parent fragments.
 * @param position - Structural keyword owning the compared slot.
 * @param entries - Evidence and its location in authored order.
 * @returns A complete document with the property, item, tuple, or root slot.
 */
export function authorSlot(
  position: Position,
  entries: readonly (readonly [Placement, Schema])[],
): Schema {
  let own: Schema | undefined;
  const members: Schema[] = [];
  const parentFragments: Schema[] = [];
  for (const [placement, declaration] of entries) {
    if (placement === 'own') own = { ...own, ...declaration };
    else if (placement === 'field-allOf') members.push(declaration);
    else if (placement === 'parent-fixed')
      parentFragments.push(slot(position, declaration));
    else
      parentFragments.push({
        ...slot(position, declaration),
        controls: {
          active:
            position === 'property' ? './mode === "on"' : '../mode === "on"',
        },
      });
  }
  if (members.length) own = { ...own, allOf: members };
  if (position === 'root') return own ?? {};
  if (position === 'items' || position === 'prefixItems')
    return {
      type: 'object',
      properties: {
        mode: { type: 'string' },
        list: {
          type: 'array',
          ...(own && slot(position, own)),
          ...(parentFragments.length && { allOf: parentFragments }),
        },
      },
    };
  return {
    type: 'object',
    properties: { mode: { type: 'string' }, ...(own && { x: own }) },
    ...(parentFragments.length && { allOf: parentFragments }),
  };
}

/**
 * Place an authored child in the matching structural keyword.
 * @param position - Keyword owning the child.
 * @param field - Schema authored at the child.
 * @returns One fragment's structural contribution.
 */
function slot(position: Position, field: Schema): Schema {
  if (position === 'items') return { items: field };
  if (position === 'prefixItems') return { prefixItems: [field] };
  return { properties: { x: field } };
}
