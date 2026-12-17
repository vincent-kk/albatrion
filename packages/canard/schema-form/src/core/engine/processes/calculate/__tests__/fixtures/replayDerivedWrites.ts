import type { PlainNode } from '../../../../__tests__/fixtures/createPlainNode';
import { createTestTree } from '../../../../__tests__/fixtures/createTestTree';
import { writeSettlementFixture } from '../../../../__tests__/fixtures/writeSettlementFixture';
import type { BlueprintSchema } from '../../../../structures/blueprint';
import { FieldNodeWriteKind, WriteOption } from '../../../../foundations/types/value';
import { settleFieldNodeMount } from '../../processes/translate';
import { runOnStepReference } from './runOnStepReference';

/**
 * Mount a form and apply input writes by path through the settlement entries, comparing every operation with the
 * model's reference unless the form uses a control the reference does not model. A thrown settlement error is kept in
 * `errors` and the history continues, as a caller that catches it would.
 * @param schema - Authored record schema of the tree and the reference
 * @param input - Source mounted first
 * @param writes - Input writes, each at an absolute path of declared names
 * @param options - `reference: false` for a form outside the reference's subset (a `visible` control); `compare` for a
 * narrower comparison, such as outputs only for a virtual group
 * @returns The root after the writes and the message of each error thrown by the mount or a write
 */
export const replayDerivedWrites = (
  schema: BlueprintSchema,
  input: unknown,
  writes: readonly { path: string; value: unknown }[] = [],
  options: {
    reference?: boolean;
    compare?: NonNullable<Parameters<typeof runOnStepReference>[2]>['compare'];
  } = {},
): { root: PlainNode; errors: string[] } => {
  const history = () => {
    const { root } = createTestTree(schema);
    const errors: string[] = [];
    const settle = (apply: () => void) => {
      try {
        apply();
      } catch (error) {
        errors.push(error instanceof Error ? error.message : String(error));
      }
    };
    settle(() => settleFieldNodeMount(root, input, WriteOption.Overwrite));
    for (const write of writes) {
      let target = root;
      for (const segment of write.path.split('/').filter(Boolean))
        target = target.__childrenByName__![segment];
      settle(() =>
        writeSettlementFixture(
          target,
          write.value,
          FieldNodeWriteKind.Input,
          WriteOption.Overwrite,
        ),
      );
    }
    return { root, errors };
  };
  return options.reference === false
    ? history()
    : runOnStepReference(schema, history, { compare: options.compare });
};
