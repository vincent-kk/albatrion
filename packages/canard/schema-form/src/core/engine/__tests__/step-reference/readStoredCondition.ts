import { arrayItemTemplate } from './arrayItemTemplate';
import { arraySlots } from './arraySlots';
import { isRecord } from './isRecord';
import { readInput } from './readInput';
import type { Projection } from './project';
import type { Field, Slot, Template, Value } from './types';

/**
 * Read a live candidate's stored value through its authored address filter.
 * @param field - Host whose own condition selects a type.
 * @param projection - Current liveness of candidate occurrences.
 * @returns Stored portions before conversion or output masking.
 */
export function readStoredCondition(
  field: Field,
  projection: Projection,
): Value {
  const reading =
    projection.bySlot.get(field.slot.id) ??
    projection.closingChildren.get(field.slot.id);
  if (!reading?.isLive) return undefined;
  for (let owner: Field | undefined = field; owner; owner = owner.parent)
    if (owner.template.hasDerivedTarget) return undefined;
  return filter(field.slot.raw, field.template, field.slot);

  /** Read what a child holds, a value without children by the type that applies to it. */
  function readOwn({ id, raw }: Slot): Value {
    const child = projection.bySlot.get(id) ?? projection.closingChildren.get(id);
    const isLeaf = child?.strategy === 'terminal' && child.nodeType !== 'union';
    return child?.isLive && isLeaf && !isRecord(raw) && !Array.isArray(raw)
      ? readInput(raw, child.accepts ?? child.types)
      : raw;
  }

  /**
   * Filter split storage or opaque data using the same typed templates.
   * @param value - Own raw source, or a value embedded in an opaque payload.
   * @param template - Address's union of authored targets.
   * @param slot - Split source at this occurrence, if present.
   * @returns Eligible stored data.
   */
  function filter(value: Value, template?: Template, slot?: Slot): Value {
    if (template?.hasDerivedTarget) return undefined;
    const split = slot && !slot.isOpaque ? slot : undefined;
    if (Array.isArray(value))
      return Array.from(
        { length: split?.itemCount ?? value.length },
        (_, index) => {
          const child = split && arraySlots(split).get(String(index));
          return filter(
            child ? readOwn(child) : value[index],
            template && arrayItemTemplate(template, index),
            child,
          );
        },
      );
    if (!isRecord(value)) return value;
    const entries = new Map<string, Value>();
    for (const [name, raw] of Object.entries(value)) {
      const part = filter(raw, template?.properties.get(name));
      if (part !== undefined) entries.set(name, part);
    }
    for (const [name, child] of split?.children ?? []) {
      const part = filter(readOwn(child), template?.properties.get(name), child);
      if (part !== undefined) entries.set(name, part);
    }
    return Object.fromEntries(entries);
  }
}
