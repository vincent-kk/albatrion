import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative } from 'node:path';

import { digest, hashFile, readJson, within } from './io.mjs';
import { packagePath } from './paths.mjs';
import { protocol } from './protocol.mjs';

const entry = packagePath + '/dist/index.node.mjs';
const copy = packagePath + '/dist/speed-binding.mjs';
const names = ['buildFieldNodeTree', 'mountFieldNode', 'setContext'];

/** Derive an allowlisted binding copy byte-for-byte from the built Node entry. */
export function bindingBytes(source) {
  for (const name of names) {
    const matches = [
      ...source.matchAll(
        new RegExp('^(?:const|let|var|function) ' + name + '(?=[ (=;])', 'gm'),
      ),
    ];
    assert.equal(
      matches.length,
      1,
      'Expected one binding declaration: ' + name,
    );
  }
  return source + '\nexport { ' + names.join(', ') + ' };\n';
}

/** Inspect built product, binding copy, and archive-local dependency resolution. */
export function describeArtifact(tree, input, { writeCopy = false } = {}) {
  assert.equal(hashFile(join(tree, 'yarn.lock')), input.lockHash);
  assert.equal(input.recipeVersion, protocol.recipeVersion);
  assert.equal(input.node, process.version);
  assert.equal(
    input.cacheKey,
    digest(
      JSON.stringify([
        input.commit,
        input.lockHash,
        input.recipeVersion,
        input.node,
      ]),
    ),
  );
  const manifest = readJson(
    within(tree, join(tree, packagePath, 'package.json')),
  );
  assert.equal(
    manifest.exports['.'].node.import.default,
    './dist/index.node.mjs',
  );
  const product = within(tree, join(tree, entry));
  const source = readFileSync(product, 'utf8');
  const binding = bindingBytes(source);
  if (writeCopy) writeFileSync(join(tree, copy), binding, { flag: 'wx' });
  assert.equal(hashFile(within(tree, join(tree, copy))), digest(binding));
  const dependencies = {};
  const require = createRequire(product);
  const specifiers = new Set(
    [...source.matchAll(/^import [^\n]+ from "([^"]+)";?$/gm)].map(
      (match) => match[1],
    ),
  );
  specifiers.add('ajv');
  for (const specifier of [...specifiers].sort()) {
    const path = within(tree, require.resolve(specifier));
    dependencies[specifier] = {
      path: relative(tree, path),
      sha256: hashFile(path),
    };
  }
  const ajv = readJson(within(tree, require.resolve('ajv/package.json')));
  return {
    input,
    packageVersion: manifest.version,
    entry,
    productHash: hashFile(product),
    copy,
    copyHash: digest(binding),
    dependencies,
    ajvVersion: ajv.version,
  };
}

/** Recompute every artifact field before allowing the worker to open the binding copy. */
export function readArtifact(manifest) {
  const tree = join(dirname(manifest), 'tree');
  const saved = readJson(manifest);
  assert.match(saved.input.commit, /^[a-f0-9]{40}$/);
  assert.deepEqual(saved, describeArtifact(tree, saved.input));
  return saved;
}
