import assert from 'node:assert/strict';
import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { digest, within } from '../io.mjs';
import { packagePath } from '../paths.mjs';
import { protocol } from '../protocol.mjs';
import {
  bindingBytes,
  describeArtifact,
  readArtifact,
} from '../verifyArtifact.mjs';

test('the generated binding requires exactly one declaration of each internal entry', () => {
  assert.throws(() => bindingBytes(''), /buildFieldNodeTree/);
  const source =
    'function buildFieldNodeTree() {}\nconst mountFieldNode = () => {};\nconst setContext = () => {};\n';
  assert.ok(bindingBytes(source).startsWith(source));
  assert.throws(() => bindingBytes(source + source), /buildFieldNodeTree/);
});

test('artifact checks detect single-byte tampering, invalid commit spelling and path escape', () => {
  const directory = mkdtempSync(join(tmpdir(), 'speed-artifact-'));
  const tree = join(directory, 'tree');
  try {
    const bundle = join(tree, packagePath, 'dist');
    const ajv = join(tree, 'node_modules', 'ajv');
    mkdirSync(bundle, { recursive: true });
    mkdirSync(ajv, { recursive: true });
    writeFileSync(
      join(ajv, 'package.json'),
      JSON.stringify({ version: 'test' }),
    );
    writeFileSync(join(ajv, 'index.js'), '');
    writeFileSync(join(tree, 'yarn.lock'), 'lock');
    writeFileSync(
      join(bundle, '..', 'package.json'),
      JSON.stringify({
        version: 'test',
        exports: {
          '.': { node: { import: { default: './dist/index.node.mjs' } } },
        },
      }),
    );
    writeFileSync(
      join(bundle, 'index.node.mjs'),
      'function buildFieldNodeTree() {}\nconst mountFieldNode = () => {};\nconst setContext = () => {};\n',
    );
    const commit = 'a'.repeat(40);
    const lockHash = digest('lock');
    const input = {
      commit,
      lockHash,
      recipeVersion: protocol.recipeVersion,
      node: process.version,
      cacheKey: digest(
        JSON.stringify([
          commit,
          lockHash,
          protocol.recipeVersion,
          process.version,
        ]),
      ),
    };
    const artifact = describeArtifact(tree, input, { writeCopy: true });
    const path = join(directory, 'artifact.json');
    writeFileSync(path, JSON.stringify(artifact));
    assert.deepEqual(readArtifact(path), artifact);
    writeFileSync(
      path,
      JSON.stringify({ ...artifact, input: { ...input, commit: '../other' } }),
    );
    assert.throws(() => readArtifact(path));
    writeFileSync(path, JSON.stringify(artifact));
    writeFileSync(join(bundle, 'speed-binding.mjs'), '!');
    assert.throws(() => readArtifact(path));
    const escape = join(tree, 'escape');
    symlinkSync(path, escape);
    assert.throws(() => within(tree, escape), /escaped/);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
