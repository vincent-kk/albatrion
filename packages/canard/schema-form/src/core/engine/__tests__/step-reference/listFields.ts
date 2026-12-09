import { append } from './append';
import { arrayItemTemplate } from './arrayItemTemplate';
import { arraySlots } from './arraySlots';
import { isArrayTemplate } from './isArrayTemplate';
import type { Field, Slot, Template } from './types';

/**
 * Address all reachable slots using their current array positions.
 * @param template - Compiled schema of the root.
 * @param root - Source slots including inactive fields.
 * @returns Fields in canonical tree order, root first.
 */
export function listFields(template: Template, root: Slot): Field[] {
  const fields: Field[] = [];
  visit(template, root, '');
  return fields;

  /**
   * Address one slot and its current schema children.
   * @param template - Per-field schema.
   * @param slot - Instance with retained source.
   * @param name - Key in the parent's child map.
   * @param parent - Runtime parent when there is one.
   * @param itemIndex - Its array position when reached through positional storage.
   */
  function visit(
    template: Template,
    slot: Slot,
    name: string,
    parent?: Field,
    itemIndex?: number,
  ): void {
    const field: Field = {
      path: parent ? append(parent.path, name) : '',
      address: parent ? [...parent.address, name] : [],
      position:
        parent && itemIndex !== undefined
          ? [...parent.position, itemIndex]
          : (parent?.position ?? []),
      itemIndex,
      name,
      slot,
      template,
      parent,
      children: [],
    };
    fields.push(field);
    parent?.children.push(field);
    for (const [key, childTemplate] of template.properties) {
      const child = slot.children.get(key);
      if (child) visit(childTemplate, child, key, field);
    }
    if (!isArrayTemplate(template)) return;
    for (const [key, child] of arraySlots(slot)) {
      const index = Number(key);
      const childTemplate = arrayItemTemplate(template, index);
      if (childTemplate) visit(childTemplate, child, key, field, index);
    }
  }
}
