import type { FieldNode } from '@/schema-form/core/surface';
import { SetValueOption, setContext } from '@/schema-form/core/surface';

/**
 * Apply a step of a model answer through the public nodes. An address without a live node takes no input.
 * @param root - The form.
 * @param step - The step.
 */
export function applyAnswerStep(
  root: FieldNode,
  step: Record<string, unknown>,
): void {
  const [mode, argument] = Object.entries(step)[0]!;
  if (mode === 'context')
    return setContext(root, argument as Record<string, unknown>);
  if (mode === 'merge' || mode === 'overwrite')
    return void root.setValue(
      argument,
      mode === 'merge' ? SetValueOption.Merge : SetValueOption.Overwrite,
    );
  const [target, ...args] = argument as [
    string | (string | number)[],
    ...unknown[],
  ];
  const segments = [target].flat();
  const node: any = segments.length
    ? root.find('/' + segments.join('/'))
    : root;
  if (!node) return;
  if (mode === 'set') node.setValue(args[0]);
  else if (mode === 'delete') node.setValue(undefined);
  else node[mode](...args);
}
