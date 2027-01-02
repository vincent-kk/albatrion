import { expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { NumberNode } from '@/schema-form/core';
import { FormErrorCode, type FormErrorRecord } from '@/schema-form/errors';

import { FEEDBACK_LIMIT } from '../constants/feedbackLimit';

// filid:contract dispatch-budget
it.each<
  [
    string,
    first: (field: NumberNode) => void,
    again: (field: NumberNode) => void,
  ]
>([
  [
    'a state',
    (field) => field.setState({ first: true }),
    (field) => field.setState({ seen: !field.state.seen }),
  ],
  [
    'a state, first told by a write',
    (field) =>
      field.batch(() => {
        field.setState({ first: true });
        field.setValue(-1);
      }),
    (field) => field.setState({ seen: !field.state.seen }),
  ],
  [
    'a state and a value in a batch',
    (field) => field.setState({ first: true }),
    (field) =>
      field.batch(() => {
        field.setState({ seen: !field.state.seen });
        field.setValue((field.value ?? 0) + 1);
      }),
  ],
])('stops an onStateChange that keeps changing %s', (_, first, again) => {
  const report = vi.fn<(record: FormErrorRecord) => void>();
  let isChanging = true;
  let calls = 0;
  const root = nodeFromJSONSchema({
    jsonSchema: { type: 'object', properties: { a: { type: 'number' } } },
    errorReporter: { hasConsumer: () => true, report },
    onStateChange: () => {
      if (++calls > 1_000) throw new Error('never stops');
      if (isChanging) again(root.find('/a') as NumberNode);
    },
  });
  const field = root.find('/a') as NumberNode;
  expect(() => first(field)).toThrow(
    expect.objectContaining({ code: FormErrorCode.FeedbackLimitExceeded }),
  );
  expect(calls).toBeGreaterThanOrEqual(FEEDBACK_LIMIT);
  expect(calls).toBeLessThanOrEqual(FEEDBACK_LIMIT + 2);
  expect(
    report.mock.calls.filter(
      ([{ code }]) => code === FormErrorCode.FeedbackLimitExceeded,
    ),
  ).toHaveLength(1);

  isChanging = false;
  calls = 0;
  field.setState({ later: true });
  expect(calls).toBe(1);
});
