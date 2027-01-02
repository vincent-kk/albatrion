import { expect } from 'vitest';

import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';

import { nodeFromJSONSchema } from '../../../../__tests__/fixtures/nodeFromJSONSchema';
import type { FieldNode } from '../../../surface';
import type { Address, Raw } from '../wave-reference/algebra';
import { MODEL_HOST } from '../wave-reference/fixtures/modelHost';
import { toInput } from '../wave-reference/fixtures/sceneInput';
import { createWaveForm } from '../wave-reference/waveForm';

/** One input in the vocabulary of the model scenes: `{ push: ['rows', value] }`, `{ set: [['rows', 0], ''] }`. */
export type SceneStep = Readonly<Record<string, Raw>>;

/**
 * Settle one history on the engine and on the wave reference and compare the watched fields and the form output after
 * the load and after every step.
 * @param schema - Schema both sides compile. A numeric name in a path is an array index.
 * @param initial - Initial data.
 * @param steps - Inputs in order.
 * @param watch - Pointers of the fields to compare, active or not.
 * @returns The engine's root after the last step, for what the reference does not cover.
 */
export function compareWithWaveForm(
  schema: Record<string, unknown>,
  initial: unknown,
  steps: readonly SceneStep[],
  watch: readonly string[],
): FieldNode {
  const root = nodeFromJSONSchema({
    jsonSchema: schema as any,
    defaultValue: initial as any,
    validator: createTestValidator(),
  }) as unknown as FieldNode;
  const reference = createWaveForm(
    schema as Raw,
    initial as Raw,
    MODEL_HOST,
    64,
  );
  const compare = (label: string): void => {
    expect(root.outputValue, label).toStrictEqual(reference.output());
    for (const pointer of watch) {
      const node = root.find(pointer);
      const { isActive, own } = reference.read(readAddress(pointer));
      expect(
        node ? { own: node.value } : 'inactive',
        label + ' ' + pointer,
      ).toStrictEqual(isActive ? { own } : 'inactive');
    }
  };
  compare('load');
  for (const [index, step] of steps.entries()) {
    applyStep(root, step);
    const outcome = reference.submit(toInput(step));
    if ('failure' in outcome) throw new Error(outcome.failure);
    compare(index + 1 + ' ' + JSON.stringify(step));
  }
  return root;
}

/** Split a pointer whose numeric names are array indices. */
const readAddress = (pointer: string): Address =>
  pointer
    .split('/')
    .slice(1)
    .map((name) => (/^\d+$/.test(name) ? Number(name) : name));

/** Apply a step through the public node surface. */
function applyStep(root: FieldNode, step: SceneStep): void {
  const [mode, argument] = Object.entries(step)[0]!;
  const [target, ...args] = argument as unknown as [
    string | (string | number)[],
    ...unknown[],
  ];
  const node: any = root.find('/' + [target].flat().join('/'));
  if (mode === 'set') node.setValue(args[0]);
  else node[mode](...args);
}
