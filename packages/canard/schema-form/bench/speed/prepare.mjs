// CLI entry: extract and build commit archives; each executable runs as a separate process.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import {
  closeSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { delimiter, dirname, join } from 'node:path';
import { parseArgs } from 'node:util';

import { digest } from './io.mjs';
import { cache, repository } from './paths.mjs';
import { protocol } from './protocol.mjs';
import { describeArtifact, readArtifact } from './verifyArtifact.mjs';

const closure = [
  '@slats/agents-assets-sync',
  '@aileron/development-helper',
  '@winglet/common-utils',
  '@winglet/json',
  '@winglet/json-schema',
  '@winglet/react-utils',
];

const bootstrap = [
  '@canard/schema-form-ajv6-plugin',
  '@canard/schema-form-ajv7-plugin',
  '@canard/schema-form-ajv8-plugin',
  '@canard/schema-form-antd5-plugin',
];

/** Read Git metadata from the source checkout without mutating it. */
function git(...args) {
  return execFileSync('git', args, { cwd: repository }).toString().trimEnd();
}

/** Build each archive in isolation and leave individual command output in its build log. */
function buildArchive(directory, input) {
  const tree = join(directory, 'tree');
  const archive = join(directory, 'tree.tar');
  mkdirSync(tree);
  git('archive', '--format=tar', '--output=' + archive, input.commit);
  execFileSync('tar', ['-xf', archive, '-C', tree]);
  rmSync(archive);
  const environment = {
    ...process.env,
    PATH: dirname(process.execPath) + delimiter + process.env.PATH,
    NODE_OPTIONS: '--max-old-space-size=4096',
  };
  delete environment.NODE_ENV;
  const log = join(directory, 'build.log');
  const descriptor = openSync(log, 'a');
  function yarn(...args) {
    console.error(input.commit.slice(0, 12), 'yarn', ...args);
    const result = spawnSync('yarn', args, {
      cwd: tree,
      env: environment,
      stdio: ['ignore', descriptor, descriptor],
    });
    if (result.error) throw result.error;
    if (result.status !== 0)
      throw new Error(
        'Build failed: yarn ' + args.join(' ') + ' (see ' + log + ')',
      );
  }
  try {
    assert.equal(
      JSON.parse(git('show', input.commit + ':package.json')).packageManager,
      'yarn@4.12.0',
    );
    assert.equal(
      execFileSync('yarn', ['--version'], { cwd: tree, env: environment })
        .toString()
        .trim(),
      '4.12.0',
    );
    assert.equal(
      execFileSync('node', ['--version'], { cwd: tree, env: environment })
        .toString()
        .trim(),
      process.version,
    );
    for (const path of [
      'slats/agents-assets-sync',
      'aileron/development-helper',
      'winglet/common-utils',
      'winglet/json',
      'winglet/json-schema',
      'winglet/react-utils',
      'canard/schema-form',
      ...bootstrap.map((name) => name.slice(1)),
    ])
      rmSync(join(tree, 'packages', path, 'dist'), {
        recursive: true,
        force: true,
      });
    yarn('install', '--immutable');
    for (const name of closure) yarn('workspace', name, 'build');
    yarn('workspace', '@canard/schema-form', 'exec', 'rolldown', '-c');
    yarn('workspace', '@canard/schema-form', 'build:types');
    for (const name of bootstrap) yarn('workspace', name, 'build');
    yarn('workspace', '@canard/schema-form', 'build');
    return describeArtifact(tree, input, { writeCopy: true });
  } finally {
    closeSync(descriptor);
  }
}

/** Use a validated cache hit or build a fresh directory and publish it atomically. */
function prepare(ref, pinned, verifyRebuild) {
  assert.match(
    ref,
    /^(?:HEAD|[0-9a-f]{40}|refs\/tags\/archive\/settlement-engine-[a-z-]+)$/,
  );
  const commit = git('rev-parse', '--verify', ref + '^{commit}');
  if (pinned) assert.equal(commit, pinned, 'Pinned tag moved');
  const lockHash = digest(
    execFileSync('git', ['show', commit + ':yarn.lock'], { cwd: repository }),
  );
  const cacheKey = digest(
    JSON.stringify([commit, lockHash, protocol.recipeVersion, process.version]),
  );
  const input = {
    commit,
    lockHash,
    cacheKey,
    tree: git('rev-parse', commit + '^{tree}'),
    recipeVersion: protocol.recipeVersion,
    node: process.version,
  };
  const location = join(cache, cacheKey);
  const manifest = join(location, 'artifact.json');
  let cached;
  try {
    cached = readArtifact(manifest);
    assert.deepEqual(cached.input, input);
  } catch {
    cached = undefined;
  }
  if (!cached || verifyRebuild) {
    const staging = mkdtempSync(join(cache, cacheKey + '-'));
    const artifact = buildArchive(staging, input);
    if (cached) {
      assert.deepEqual(
        artifact,
        cached,
        'Independent archive build differed: ' + staging,
      );
      rmSync(staging, { recursive: true });
    } else {
      writeFileSync(
        join(staging, 'artifact.json'),
        JSON.stringify(artifact, null, 2) + '\n',
      );
      if (readCachedLocation(location))
        renameSync(location, staging + '-invalid');
      renameSync(staging, location);
    }
  }
  readArtifact(manifest);
  return { ref, manifest };
}

/** Detect a cache entry even when its manifest is missing or corrupt. */
function readCachedLocation(location) {
  return spawnSync('test', ['-e', location]).status === 0;
}

const { values } = parseArgs({
  options: {
    candidate: { type: 'string', default: 'HEAD' },
    reference: { type: 'string', default: 'base' },
    'verify-rebuild': { type: 'boolean' },
    diagnostic: { type: 'boolean' },
    output: { type: 'string', default: join(cache, 'arms.json') },
  },
});
assert.equal(values.reference, 'base');
if (!values.diagnostic)
  assert.equal(
    git('status', '--porcelain', '--untracked-files=normal'),
    '',
    'A formal candidate requires a clean checkout',
  );
mkdirSync(cache, { recursive: true });
const [baseRef, baseCommit] = protocol.references.base;
const arms = {
  base: prepare('refs/tags/' + baseRef, baseCommit, values['verify-rebuild']),
  candidate: prepare(values.candidate, null, values['verify-rebuild']),
};
mkdirSync(dirname(values.output), { recursive: true });
const temporary = values.output + '.' + process.pid;
writeFileSync(temporary, JSON.stringify(arms, null, 2) + '\n');
renameSync(temporary, values.output);
console.log(values.output);
