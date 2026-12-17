import { expect, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import { step } from '../../../../../__tests__/step-reference/step';
import type {
  Settlement,
  Write,
} from '../../../../../__tests__/step-reference/types';
import type { BlueprintSchema } from '../../../../../structures/blueprint';

/** An addressed kind switch, sibling write or subtree reset in the batch. */
type Member = Write | Extract<Settlement, { kind: 'reset' }>;

/**
 * Compare a public batch with the same committed prefix readings outside it.
 * @param schema - Form with one generated union at /u.
 * @param load - Shared initial state for the interpreters.
 * @param writes - Kind switches and scoped resets with a sibling write to observe the scope.
 */
export function compareBranchUnionBatch(
  schema: Exclude<BlueprintSchema, boolean>,
  load: Extract<Settlement, { kind: 'load' }>,
  writes: readonly Member[],
): void {
  const onChange = vi.fn();
  const batched = nodeFromJSONSchema({
    jsonSchema: schema,
    defaultValue: load.value,
    onChange,
  });
  const separate = nodeFromJSONSchema({
    jsonSchema: schema,
    defaultValue: load.value,
  });
  const initial = step(schema, undefined, load);
  const batchedHost = batched.find('/u')!;
  const separateHost = separate.find('/u')!;
  let reference = initial;
  onChange.mockClear();
  batched.batch(() => {
    for (const write of writes) {
      const batchedNode = batched.find(write.path)!;
      const separateNode = separate.find(write.path)!;
      if ('kind' in write) {
        separateNode.resetSubtree();
        batchedNode.resetSubtree();
      } else {
        separateNode.setValue(write.value);
        batchedNode.setValue(write.value);
      }
      reference = step(schema, reference.state, write);
      expect(batched.outputValue).toEqual(separate.outputValue);
      expect(batched.outputValue).toEqual(reference.readings.get('')?.output);
      expect(batchedHost.children?.map(({ path }) => path)).toEqual(
        separateHost.children?.map(({ path }) => path),
      );
      expect(batchedHost.inactiveValues).toEqual(separateHost.inactiveValues);
      expect(onChange).not.toHaveBeenCalled();
    }
  });
  const batch = step(schema, initial.state, { kind: 'batch', writes });
  expect(batched.outputValue).toEqual(batch.readings.get('')?.output);
  expect(onChange).toHaveBeenCalledExactlyOnceWith(batched.outputValue);
}
