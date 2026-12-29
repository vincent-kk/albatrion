import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';
import {
  type FieldNode,
  buildFieldNodeTree,
  mountFieldNode,
} from '@/schema-form/core/surface';

/** The keywords that one declaration gives, by the order in which settings replace each other. */
const SETTINGS = ['title', 'default', 'options', 'controls', 'presentation', 'properties'];

/**
 * Open a form with a value.
 * @param report - Receives the errors and warnings the form reports; left out, nobody listens.
 */
export function openForm(
  jsonSchema: unknown,
  value: unknown,
  report?: (record: unknown) => void,
): FieldNode {
  const root = buildFieldNodeTree({
    jsonSchema: jsonSchema as never,
    defaultValue: structuredClone(value) as never,
    validator: createTestValidator(),
    ...(report && { errorReporter: { hasConsumer: () => true, report } }),
  }) as unknown as FieldNode;
  mountFieldNode(root);
  return root;
}

/**
 * List what a field and every one below it shows.
 * @param root - The form.
 * @param address - The field.
 * @param write - Writes the schema of a field in the form that is compared.
 */
export function listShown(
  root: FieldNode,
  address = '/p',
  write: (schema: unknown) => unknown = (schema) => schema,
): string[] {
  const list = (node: FieldNode): string[] => {
    const schema = write(node.jsonSchema) as Record<string, unknown>;
    const shown = SETTINGS.filter((key) => schema[key] !== undefined).map((key) => [
      key,
      key === 'properties' ? Object.keys(schema[key] as object) : schema[key],
    ]);
    const line = node.path + ' ' + JSON.stringify(shown);
    const below = (node.children ?? []).flatMap((child) => list(child as FieldNode));
    return [line, ...below];
  };
  const field = address === '' ? root : root.find(address);
  return field ? list(field as FieldNode) : [];
}
