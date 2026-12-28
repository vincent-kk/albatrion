import { vi } from 'vitest';

import * as compiler from '../../processes/prepare/utils/compileGraph';
import { compileRoot } from '../../processes/prepare/utils/compileGraph/utils/compileRoot';
import { readAdmissionFeatures } from '../../processes/prepare/utils/compileGraph/utils/readAdmissionFeatures';
import { REFUSAL_CONTROLS_INJECT } from '../../processes/prepare/constants/compileRefusal';

/**
 * Open a form that has conditions and handlers together, which the compiler refuses until every rule for it is in place.
 * Only that refusal is passed: a form it names is compiled with both facts, and any other refusal stands.
 * @param open - Opens the form and returns what the test reads.
 * @returns What `open` returns.
 * @throws Error when no form met the refusal, so that a test of such a form cannot pass on another one.
 */
export function openJointForm<Opened>(open: () => Opened): Opened {
  const { compileGraph } = compiler;
  let passed = 0;
  const calls = vi
    .spyOn(compiler, 'compileGraph')
    .mockImplementation((input) => {
      const compiled = compileGraph(input);
      if (compiled !== REFUSAL_CONTROLS_INJECT) return compiled;
      passed++;
      return compileRoot(input, readAdmissionFeatures(input.root));
    });
  try {
    const opened = open();
    if (!passed) throw new Error('the form met no refusal to pass');
    return opened;
  } finally {
    calls.mockRestore();
  }
}
