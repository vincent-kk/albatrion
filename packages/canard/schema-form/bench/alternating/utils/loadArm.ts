import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';

import { type CurrentBundle, adaptCurrentBundle } from './adaptCurrentBundle';
import { type LegacyBundle, adaptLegacyBundle } from './adaptLegacyBundle';
import type { Arm, ArmInput } from './types';

/** Generation-specific probes appended to a copy of the input bytes. */
const probe = `
export const __measurementBindings = {
  buildFieldNodeTree: typeof buildFieldNodeTree === 'function' ? buildFieldNodeTree : undefined,
  mountFieldNode: typeof mountFieldNode === 'function' ? mountFieldNode : undefined,
  setContext: typeof setContext === 'function' ? setContext : undefined,
  nodeFromJSONSchema: typeof nodeFromJSONSchema === 'function' ? nodeFromJSONSchema : undefined,
  contextNodeFactory: typeof contextNodeFactory === 'function' ? contextNodeFactory : undefined,
  legacyBatchOption: typeof SetValueOption === 'object' ? SetValueOption.BatchDefault : undefined,
};`;

/**
 * Copy the frozen bytes beside the package dependencies and select their generation adapter.
 * @param input - Arm name and readable path to a trusted built ESM bundle
 * @returns Engine and SHA-256 of the exact input bytes
 * @throws If the bundle has no supported mount exports
 */
export async function loadArm(input: ArmInput): Promise<Arm> {
  const bytes = readFileSync(input.path);
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  const directory = new URL(
    '../../.results/alternating-bundles/',
    import.meta.url,
  );
  const bundle = new URL(`${sha256}.mjs`, directory);
  const temporary = new URL(`${sha256}-${process.pid}.tmp`, directory);
  mkdirSync(directory, { recursive: true });
  writeFileSync(temporary, Buffer.concat([bytes, Buffer.from(`\n${probe}\n`)]));
  renameSync(temporary, bundle);
  const { __measurementBindings: bindings, ValidationMode } = (await import(
    bundle.href
  )) as {
    __measurementBindings: Partial<CurrentBundle & LegacyBundle>;
    ValidationMode: { None: number };
  };
  if (bindings.buildFieldNodeTree && bindings.mountFieldNode)
    return {
      ...input,
      sha256,
      engine: adaptCurrentBundle(
        bindings as CurrentBundle,
        ValidationMode.None,
      ),
    };
  if (bindings.nodeFromJSONSchema)
    return {
      ...input,
      sha256,
      engine: adaptLegacyBundle(bindings as LegacyBundle, ValidationMode.None),
    };
  throw new Error(`Unsupported engine generation in ${input.path}`);
}
