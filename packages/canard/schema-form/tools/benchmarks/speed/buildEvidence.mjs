import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { digest } from './io.mjs';
import { packagePath, repository } from './paths.mjs';

/** Read Git state without mutating the checkout. */
function git(...args) {
  return execFileSync('git', args, { cwd: repository }).toString().trimEnd();
}

/** Require clean build inputs while the separately fingerprinted harness and summaries may differ. */
export function assertCleanInputs() {
  assert.equal(
    git(
      'status',
      '--porcelain',
      '--untracked-files=all',
      '--',
      '.',
      ':(exclude)' + packagePath + '/tools/benchmarks/speed/**',
      ':(exclude,glob)' +
        packagePath +
        '/agents-workflow/steps/*/records/speed-summaries/**',
    ),
    '',
    'A formal candidate requires clean build inputs',
  );
}

/** Record Work 2 evidence for HEAD or a verified ancestor with the same executable tree. */
export function readEvidence(file, head, testedCommit = head) {
  assert.ok(file, 'Formal measurement requires Work 2 evidence');
  assert.match(testedCommit, /^[a-f0-9]{40}$/);
  const path = resolve(file);
  const bytes = readFileSync(path);
  assert.ok(
    bytes.includes(Buffer.from(testedCommit)),
    'Work 2 evidence must identify the tested commit',
  );
  if (testedCommit !== head) {
    git('merge-base', '--is-ancestor', testedCommit, head);
    assert.equal(
      git(
        'diff',
        '--name-only',
        testedCommit,
        head,
        '--',
        '.',
        ':(exclude)' + packagePath + '/agents-workflow/**',
        ':(exclude)' +
          packagePath +
          '/tools/engine-tests/lists/failing-tests.tsv',
      ),
      '',
      'Work 2 evidence predates changes to executable inputs',
    );
  }
  return { path, hash: digest(bytes), commit: head, testedCommit };
}
