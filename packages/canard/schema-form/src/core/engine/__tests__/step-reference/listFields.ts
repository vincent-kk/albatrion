import { append } from './append';
import { arrayItemTemplate } from './arrayItemTemplate';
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
   */
  function visit(
    template: Template,
    slot: Slot,
    name: string,
    parent?: Field,
  ): void {
    const field: Field = {
      path: parent ? append(parent.path, name) : '',
      address: parent ? [...parent.address, name] : [],
      position:
        parent && isArrayTemplate(parent.template)
          ? [...parent.position, Number(name)]
          : (parent?.position ?? []),
      name,
      slot,
      template,
      parent,
      children: [],
    };
    fields.push(field);
    parent?.children.push(field);
    for (const [key, child] of slot.children) {
      const childTemplate =
        template.properties.get(key) ??
        arrayItemTemplate(template, Number(key));
      if (childTemplate) visit(childTemplate, child, key, field);
    }
  }
}
