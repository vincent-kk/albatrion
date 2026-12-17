import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire, registerHooks } from 'node:module';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { hashFile, within } from './io.mjs';
import { readInjectKey } from './readInjectKey.mjs';
import { createValidator } from './validator.mjs';
import { readArtifact } from './verifyArtifact.mjs';

/** Load only the verified binding copy and archive-local dependencies. */
export async function openBinding(manifest, synthetic) {
  const tree = join(dirname(manifest), 'tree');
  const artifact = readArtifact(manifest);
  const path = within(
    tree,
    synthetic ? synthetic.path : join(tree, artifact.copy),
  );
  const copyHash = hashFile(path);
  assert.equal(copyHash, synthetic ? synthetic.hash : artifact.copyHash);
  const dependencies = new Map();
  const hooks = registerHooks({
    load(url, context, nextLoad) {
      if (url.startsWith('file:')) {
        const absolute = within(tree, fileURLToPath(url));
        dependencies.set(relative(tree, absolute), hashFile(absolute));
      }
      return nextLoad(url, context);
    },
  });
  try {
    const engine = await import(pathToFileURL(path).href);
    const Ajv = createRequire(path)('ajv');
    assert.equal(dependencies.get(relative(tree, path)), copyHash);
    return {
      engine,
      injectKey: readInjectKey(readFileSync(path, 'utf8')),
      copyHash,
      productHash: artifact.productHash,
      loaded: relative(tree, path),
      dependencies: Object.fromEntries([...dependencies].sort()),
      createValidator: () => createValidator(Ajv),
    };
  } finally {
    hooks.deregister();
  }
}

/** Recognize a structured, load-phase refusal by its own bundle's public guards. */
export function classifyFailure(engine, errors, phase) {
  const distinct = [...new Set(errors)];
  const [error] = distinct;
  const refusal = error?.details?.refusal;
  if (
    phase === 'load' &&
    distinct.length === 1 &&
    engine.isJSONSchemaError(error) &&
    error.code === engine.FormErrorCode.UnknownJsonSchema &&
    typeof refusal === 'string' &&
    refusal.trim()
  ) {
    return {
      status: 'refused',
      phase,
      code: error.code,
      refusal,
      reason: error.message,
    };
  }
  return {
    status: 'invalid',
    phase,
    code: error?.code ?? null,
    refusal: null,
    reason: distinct
      .map((item) =>
        item instanceof Error ? (item.stack ?? item.message) : String(item),
      )
      .join('\n'),
  };
}
