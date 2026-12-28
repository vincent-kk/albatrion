import {
  type FieldNode,
  buildFieldNodeTree,
  mountFieldNode,
} from '@/schema-form/core/surface';

/**
 * Open a form whose field `go` has a handler, and let the handler run once, unless the test does.
 * @param properties - The fields beside `go`.
 * @param initial - The data beside `go`.
 * @param write - What the handler returns while `go` is 1.
 * @param first - Whether the load or a write after it makes `go` 1, or nothing yet.
 * @param $defs - The definitions the fields refer to.
 * @returns The form, its value without `go`, and the error the input threw, if any.
 */
export function fireHandler(
  properties: Readonly<Record<string, unknown>>,
  initial: object,
  write: unknown,
  first: 'load' | 'write' | 'none' = 'write',
  $defs: Readonly<Record<string, unknown>> = {},
) {
  const inject = (value: unknown) => (value === 1 ? write : undefined);
  const root = buildFieldNodeTree({
    jsonSchema: {
      type: 'object',
      properties: {
        go: { type: 'number', controls: { inject } },
        ...properties,
      },
      $defs,
    } as any,
    defaultValue: first === 'load' ? { go: 1, ...initial } : initial,
  }) as unknown as FieldNode;
  let error: any;
  try {
    mountFieldNode(root);
    if (first === 'write') root.find('/go')!.setValue(1);
  } catch (thrown) {
    error = thrown;
  }
  const { go: _, ...output } = root.outputValue as Record<string, unknown>;
  return { root, output, error };
}
