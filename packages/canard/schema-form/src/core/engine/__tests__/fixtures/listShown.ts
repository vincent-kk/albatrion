import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';
import {
  type FieldNode,
  buildFieldNodeTree,
  mountFieldNode,
} from '@/schema-form/core/surface';

/** The keywords that one declaration gives, by the order in which settings replace each other. */
const SETTINGS = ['title', 'default', 'options', 'controls', 'presentation', 'properties'];

/** Open a form with a value. */
export function openForm(jsonSchema: unknown, value: unknown): FieldNode {
  const root = buildFieldNodeTree({
    jsonSchema: jsonSchema as never,
    defaultValue: structuredClone(value) as never,
    validator: createTestValidator(),
  }) as unknown as FieldNode;
  mountFieldNode(root);
  return root;
}

/** List what every field below `p` shows. */
export function listShown(root: FieldNode): string[] {
  const list = (node: FieldNode): string[] => {
    const schema = node.jsonSchema as Record<string, unknown>;
    const shown = SETTINGS.filter((key) => schema[key] !== undefined).map((key) => [
      key,
      key === 'properties' ? Object.keys(schema[key] as object) : schema[key],
    ]);
    const line = node.path + ' ' + JSON.stringify(shown);
    const below = (node.children ?? []).flatMap((child) => list(child as FieldNode));
    return [line, ...below];
  };
  const p = root.find('/p');
  return p ? list(p as FieldNode) : [];
}
