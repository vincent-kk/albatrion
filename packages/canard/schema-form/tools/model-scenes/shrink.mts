import { isDeepStrictEqual } from 'node:util';

import { isArray } from '@winglet/common-utils/filter';

import type { Difference } from '../../src/core/engine/__tests__/fixtures/model-answers/compareReading.ts';
import { judgeModelAnswer } from '../../src/core/engine/__tests__/fixtures/judgeModelAnswer.ts';
import type { ModelAnswer } from '../../src/core/engine/__tests__/fixtures/modelAnswers.ts';
import type { ModelWorker } from './model-worker.mjs';

type Form = Omit<ModelAnswer, 'reads'>;

/** Try removing a whole step or branch before descending into its contents. */
function* deletions(value: unknown, schema: boolean): Generator<unknown> {
  if (isArray(value)) {
    if (!schema || value.length > 1)
      for (let index = 0; index < value.length; index++)
        yield [...value.slice(0, index), ...value.slice(index + 1)];
    for (const [index, item] of value.entries())
      for (const smaller of deletions(item, schema))
        yield [...value.slice(0, index), smaller, ...value.slice(index + 1)];
  } else if (value && typeof value === 'object') {
    const keys = Object.keys(value);
    for (const key of keys) {
      if (schema && keys.length === 1) break;
      // Removing a declaration's type can create a different defect at a previously valid load.
      if (schema && key === 'type' && 'type' in value && (typeof value.type === 'string' || isArray(value.type))) continue;
      const copy: Record<string, unknown> = { ...value };
      delete copy[key];
      yield copy;
    }
    for (const [key, item] of Object.entries(value)) {
      if (schema && key === 'type' && isArray(item)) continue;
      for (const smaller of deletions(item, schema)) yield { ...value, [key]: smaller };
    }
  }
}

/** Keep the required form envelope, including its identity for the report. */
function* candidates(form: Form, original: Difference): Generator<Form> {
  for (const key of ['steps', 'schema', 'initial', 'context', 'inject'] as const) {
    // A schema rejected on load cannot validate its own simplification.
    if (key === 'schema' && original.error !== undefined) continue;
    if ((key === 'context' || key === 'inject') && key in form) {
      const copy = { ...form };
      delete copy[key];
      yield copy;
    }
    for (const smaller of deletions(form[key], key === 'schema')) yield { ...form, [key]: smaller };
  }
}

/**
 * Recheck even the starting form with Lean. Stop when no single deletion preserves a difference.
 * A rejected input, refusal or unrelated engine exception cannot replace a value mismatch.
 */
export async function shrink(worker: ModelWorker, answer: ModelAnswer, original: Difference) {
  // What the form reports was told for the whole form, not for a smaller one.
  const { reads, missing, ...form } = answer;
  const reproduce = async (candidate: Form, required = false) => {
    const confirmed = await worker.complete(candidate, required);
    if (!confirmed) return;
    const difference = judgeModelAnswer(confirmed);
    if (difference.kind === 'different' && difference.index === candidate.steps.length &&
        difference.path === original.path && difference.error === original.error &&
        (original.error !== undefined ||
          (isDeepStrictEqual(difference.model, original.model) && isDeepStrictEqual(difference.engine, original.engine))))
      return { form: candidate, difference };
  };
  let current = await reproduce({ ...form, steps: form.steps.slice(0, original.index) }, true);
  if (!current) throw new Error(`Cannot reproduce ${answer.name} with the current model`);
  for (;;) {
    let reduced = false;
    for (const candidate of candidates(current.form, original)) {
      const result = await reproduce(candidate);
      if (!result) continue;
      current = result;
      reduced = true;
      break;
    }
    if (!reduced) return current;
  }
}
