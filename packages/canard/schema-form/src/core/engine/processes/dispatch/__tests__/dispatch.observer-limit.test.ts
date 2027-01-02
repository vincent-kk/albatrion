import { describe, expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { FieldNode, NumberNode } from '@/schema-form/core';
import { FormErrorCode, type FormErrorRecord } from '@/schema-form/errors';

import { FEEDBACK_LIMIT } from '../constants/feedbackLimit';

type Act = (root: FieldNode, count: number) => void;
const find = (root: FieldNode, path: string) => root.find(path) as NumberNode;

/** Open a form whose observers act once the test starts them. */
const open = (acts: { onChange?: Act; onStateChange?: Act }) => {
  const report = vi.fn<(record: FormErrorRecord) => void>();
  const watch = { isActing: false, calls: 0 };
  const observe = (act?: Act) => () => {
    if (++watch.calls > 5_000) throw new Error('never stops');
    if (watch.isActing) act?.(root, watch.calls);
  };
  const root: FieldNode = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: Object.fromEntries(
        Array.from({ length: 50 }, (_, index) => [
          'f' + index,
          { type: 'number' },
        ]),
      ),
    },
    defaultValue: { f0: 0 },
    errorReporter: { hasConsumer: () => true, report },
    onChange: observe(acts.onChange),
    onStateChange: observe(acts.onStateChange),
  }) as unknown as FieldNode;
  watch.calls = 0;
  const countLimits = () =>
    report.mock.calls.filter(
      ([{ code }]) => code === FormErrorCode.FeedbackLimitExceeded,
    ).length;
  return { root, watch, countLimits };
};
const writeBoth: Act = (root, count) => {
  find(root, '/f0').setValue(count);
  find(root, '/f1').setValue(-count);
};
const batchBoth: Act = (root, count) =>
  root.batch(() => {
    find(root, '/f0').setValue(count);
    find(root, '/f1').setState({ seen: count % 2 === 0 });
  });

// filid:contract dispatch-budget
describe('observers that keep changing the form', () => {
  it.each<[string, Parameters<typeof open>[0]]>([
    ['onChange writes twice', { onChange: writeBoth }],
    [
      'both observers batch a value and a state',
      { onChange: batchBoth, onStateChange: batchBoth },
    ],
    [
      'onChange batches and onStateChange writes',
      { onChange: batchBoth, onStateChange: writeBoth },
    ],
  ])('stop for the whole write that began them when %s', (_, acts) => {
    const { root, watch, countLimits } = open(acts);
    for (const round of [1, 2]) {
      watch.isActing = true;
      watch.calls = 0;
      expect(() => find(root, '/f0').setValue(-round)).toThrow(
        expect.objectContaining({ code: FormErrorCode.FeedbackLimitExceeded }),
      );
      expect(watch.calls).toBe(FEEDBACK_LIMIT);
      expect(countLimits()).toBe(round);

      watch.isActing = false;
      watch.calls = 0;
      find(root, '/f2').setValue(round);
      expect(watch.calls).toBe(1);
    }
  });

  it('keep what they wrote after they stopped', () => {
    const { root, watch } = open({ onChange: writeBoth });
    watch.isActing = true;
    expect(() => find(root, '/f0').setValue(-1)).toThrow();
    // The first call writes last, when the others have ended.
    expect(find(root, '/f1').value).toBe(-1);
  });

  it('are all called when one of them writes many fields that lead to no other write', () => {
    const { root, watch, countLimits } = open({
      onChange: (form, count) => {
        if (count > 1) return;
        for (let index = 1; index < 50; index++)
          find(form, '/f' + index).setValue(index);
      },
    });
    watch.isActing = true;
    find(root, '/f0').setValue(-1);
    expect(watch.calls).toBe(50);
    expect(countLimits()).toBe(0);
  });
});
