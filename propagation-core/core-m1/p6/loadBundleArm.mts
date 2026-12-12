import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { type CurrentBundle, adaptCurrentBundle } from '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form/bench/alternating/utils/adaptCurrentBundle.ts';
import { type LegacyBundle, adaptLegacyBundle } from '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form/bench/alternating/utils/adaptLegacyBundle.ts';
import type { Arm, ArmInput } from '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form/bench/alternating/utils/types.ts';

// Identical measurement probe and generation adaptation to PKG's loadArm.ts.
const probe = `
export const __measurementBindings = {
  buildFieldNodeTree: typeof buildFieldNodeTree === 'function' ? buildFieldNodeTree : undefined,
  mountFieldNode: typeof mountFieldNode === 'function' ? mountFieldNode : undefined,
  setContext: typeof setContext === 'function' ? setContext : undefined,
  nodeFromJSONSchema: typeof nodeFromJSONSchema === 'function' ? nodeFromJSONSchema : undefined,
  contextNodeFactory: typeof contextNodeFactory === 'function' ? contextNodeFactory : undefined,
  legacyBatchOption: typeof SetValueOption === 'object' ? SetValueOption.BatchDefault : undefined,
};`;

export async function loadBundleArm(input: ArmInput): Promise<Arm> {
  const bytes = readFileSync(input.path);
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  const directory = fileURLToPath(new URL('../../out/bundle-cache/', import.meta.url));
  const armName = encodeURIComponent(input.name).slice(0, 64);
  const armDigest = createHash('sha256').update(input.name).digest('hex').slice(0, 12);
  const bundle = join(directory, `${sha256}-${armName}-${armDigest}.mjs`);
  const temporary = `${bundle}-${process.pid}.tmp`;
  mkdirSync(directory, { recursive: true });
  writeFileSync(temporary, Buffer.concat([bytes, Buffer.from(`\n${probe}\n`)]));
  renameSync(temporary, bundle);
  let loaded;
  try {
    loaded = await import(pathToFileURL(bundle).href);
  } catch (error) {
    throw new Error(`Bundle import failed from ${bundle}: ${error instanceof Error ? error.message : String(error)}`, { cause: error });
  }
  const { __measurementBindings: bindings, ValidationMode } = loaded as {
    __measurementBindings: Partial<CurrentBundle & LegacyBundle>;
    ValidationMode: { None: number };
  };
  if (bindings.buildFieldNodeTree && bindings.mountFieldNode)
    return { ...input, sha256, engine: adaptCurrentBundle(bindings as CurrentBundle, ValidationMode.None) };
  if (bindings.nodeFromJSONSchema)
    return { ...input, sha256, engine: adaptLegacyBundle(bindings as LegacyBundle, ValidationMode.None) };
  throw new Error(`Unsupported engine generation in ${input.path}`);
}
