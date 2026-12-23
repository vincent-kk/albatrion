import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import {
  type FieldNode,
  SetValueOption,
  isArrayNode,
} from '@/schema-form/core/surface';

import type { AuthoredSchema } from '../../../../../../../foundations/types/jsonSchema';

/** One public input of a history. An address is a JSON Pointer; the empty one is the form. */
export type Input =
  | { readonly merge: Readonly<Record<string, unknown>> }
  | { readonly overwrite: Readonly<Record<string, unknown>> }
  | { readonly set: readonly [address: string, value: unknown] }
  | { readonly push: readonly [address: string, value?: unknown] }
  | {
      readonly insert: readonly [
        address: string,
        index: number,
        value: unknown,
      ];
    }
  | { readonly remove: readonly [address: string, index: number] };

/**
 * Open a form and apply inputs one by one.
 * @param schema - Authored form.
 * @param initial - Data the form opens with.
 * @param inputs - Public inputs in order.
 * @returns The form, and its whole value after the load and after every input.
 * @throws Error when an address has no live node.
 */
export function replayInputs(
  schema: AuthoredSchema,
  initial: unknown,
  inputs: readonly Input[],
) {
  const root = nodeFromJSONSchema({
    jsonSchema: schema,
    defaultValue: initial,
  }) as FieldNode;
  const outputs = [root.outputValue];
  for (const input of inputs) {
    applyInput(root, input);
    outputs.push(root.outputValue);
  }
  return { root, outputs };
}

/**
 * Apply one input through the public node.
 * @param root - The form.
 * @param input - The input.
 * @throws Error when its address has no live node.
 */
export function applyInput(root: FieldNode, input: Input): void {
  if ('merge' in input) return root.setValue(input.merge, SetValueOption.Merge);
  if ('overwrite' in input) return root.setValue(input.overwrite);
  const [[verb, [address]]] = Object.entries(input) as [
    [string, [string, ...unknown[]]],
  ];
  const node = address ? root.find(address) : root;
  if (!node) throw new Error('No live node at ' + address);
  if ('set' in input) return node.setValue(input.set[1]);
  if (!isArrayNode(node)) throw new Error(verb + ' needs an array');
  if ('push' in input) node.push(input.push[1]);
  else if ('insert' in input) node.insert(input.insert[1], input.insert[2]);
  else node.remove(input.remove[1]);
}
