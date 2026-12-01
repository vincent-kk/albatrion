import type { ModelValue } from '../../../types/modelData';
import type { WriteTarget } from '../../../types/write';
import type { WriteStep } from '../../../types/writeStep';
import { readInstalledSource } from '../../../utils/sources/readInstalledSource';
import { readWorkingValue } from './readWorkingValue';
import type { ResolvedWritePath } from './resolveWritePath';
import { resolveWritePath } from './resolveWritePath';

/**
 * Capture the source installed by one mounted input write before automatic effects.
 * @param step - Caller overlay immediately after application
 * @param target - Held input lifetime or its address
 * @param channel - Direct write or evaluated updater
 * @returns Stored source, including virtual members in order, or absence for an invalid target
 */
export function readInputEmission(
  step: WriteStep,
  target: WriteTarget,
  channel: 'write' | 'update',
): { channel: 'write' | 'update'; value: unknown } | undefined {
  const resolve = (address: WriteTarget) =>
    resolveWritePath(
      step.blueprint,
      step.sources,
      step.baseline,
      (path) => readWorkingValue(step, path),
      address,
    )?.at(-1);
  const binding = resolve(target);
  if (!binding) return undefined;
  if (binding.template.kind !== 'virtual')
    return { channel, value: readBindingSource(step, binding) };
  const parent = binding.source.path.slice(0, -1);
  const value = (binding.template.fields ?? []).map((name) => {
    const member = resolve({ path: [...parent, name] });
    return member && readBindingSource(step, member);
  });
  return { channel, value };
}

/**
 * Read an installed binding using the layout that owns its source.
 * @param step - Post-write source editor and blueprint
 * @param binding - Resolved slot and its selected declaration
 * @returns The stored scalar, opaque value or assembled container
 */
function readBindingSource(
  step: WriteStep,
  { source }: ResolvedWritePath[number],
): ModelValue {
  return readInstalledSource(
    step.sources,
    step.blueprint.nodes[source.template],
    source,
  );
}
