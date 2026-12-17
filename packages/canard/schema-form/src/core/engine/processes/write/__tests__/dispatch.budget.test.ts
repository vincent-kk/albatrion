import { describe, expect, it, vi } from 'vitest';

import { createDispatchTree } from '@/schema-form/core/engine/__tests__/fixtures/createDispatchTree';
import type { DispatchTestNode } from '@/schema-form/core/engine/__tests__/fixtures/createDispatchTree';
import {
  FieldNodeEventType,
  FieldNodeRequestType,
} from '@/schema-form/core/engine/structures/record';
import { FieldNodeState } from '@/schema-form/core/engine/foundations/types/state';
import { FormErrorCode } from '@/schema-form/errors';

import { dispatchBatch } from '../utils/entry/dispatchBatch';
import { dispatchClearExternalErrors } from '../utils/entry/dispatchClearExternalErrors';
import { dispatchClearSubtreeState } from '../utils/entry/dispatchClearSubtreeState';
import { dispatchMount } from '../utils/entry/dispatchMount';
import { dispatchRequest } from '../utils/entry/dispatchRequest';
import { dispatchSetExternalErrors } from '../utils/entry/dispatchSetExternalErrors';
import { dispatchSetState } from '../utils/entry/dispatchSetState';
import { dispatchSetSubtreeState } from '../utils/entry/dispatchSetSubtreeState';
import { dispatchSetValue } from '../utils/entry/dispatchSetValue';
import { readFieldNodeRevision } from '../utils/read/readFieldNodeRevision';
import { subscribeFieldNode } from '../utils/read/subscribeFieldNode';
import { getDispatchChild } from './fixtures/getDispatchChild';

// filid:contract dispatch-budget
describe('dispatcher budgets', () => {
  it('EVENT-008 EVENT-021 ERROR-070 throw after the final committed feedback wave', () => {
    const { root, runtime } = createDispatchTree({ type: 'number' });
    let deliveries = 0;
    subscribeFieldNode(root, () => {
      deliveries += 1;
      if (deliveries <= 33) dispatchSetValue(root, deliveries);
    });
    expect(() => dispatchSetValue(root, 0)).toThrow();
    expect(root.__outputValue__).toBeGreaterThanOrEqual(32);
    expect(runtime.diagnostics.status).toBe('stable');
  });

  it('EVENT-008 delivers the last committed value to unaffected listeners', () => {
    const { root } = createDispatchTree({ type: 'number' });
    let feedbackCalls = 0;
    const observed: unknown[] = [];
    subscribeFieldNode(root, () => {
      feedbackCalls += 1;
      dispatchSetValue(root, feedbackCalls);
    });
    subscribeFieldNode(root, () => observed.push(root.__outputValue__));
    expect(() => dispatchSetValue(root, 0)).toThrow();
    expect(observed.at(-1)).toBe(root.__outputValue__);
    expect(observed.length).toBe(feedbackCalls);
  });

  it('EVENT-008 refuses the 33rd feedback write without notifying and accepts the next caller write', () => {
    const { root, runtime } = createDispatchTree({ type: 'string' });
    const observed: unknown[] = [];
    let feedbackCalls = 0;
    let feedbackEnabled = true;
    subscribeFieldNode(root, () => {
      observed.push(root.__outputValue__);
      if (feedbackEnabled && feedbackCalls < 33)
        dispatchSetValue(root, `p${feedbackCalls++}`);
    });

    expect(() => dispatchSetValue(root, 'go')).toThrow();
    expect(feedbackCalls).toBe(33);
    expect(root.__outputValue__).toBe('p31');
    expect(observed).toHaveLength(33);
    expect(observed.at(-1)).toBe('p31');
    expect(runtime.entryDepth).toBe(0);

    feedbackEnabled = false;
    dispatchSetValue(root, 'caller');
    expect(root.__outputValue__).toBe('caller');
    expect(observed).toHaveLength(34);
    expect(runtime.entryDepth).toBe(0);
  });

  it('EVENT-008 refuses a listener batch as a whole at the feedback limit', () => {
    const { root, runtime } = createDispatchTree({ type: 'string' });
    let feedbackCalls = 0;
    let batchRan = false;
    const observed: unknown[] = [];
    subscribeFieldNode(root, () => {
      observed.push(root.__outputValue__);
      if (feedbackCalls < 32) dispatchSetValue(root, `p${feedbackCalls++}`);
      else
        dispatchBatch(root, () => {
          batchRan = true;
          dispatchSetValue(root, 'blocked');
        });
    });

    expect(() => dispatchSetValue(root, 'go')).toThrow();
    expect(batchRan).toBe(false);
    expect(root.__outputValue__).toBe('p31');
    expect(observed).toHaveLength(33);
    expect(runtime.entryDepth).toBe(0);
    expect(runtime.batchDepth ?? 0).toBe(0);
  });

  it('EVENT-008 refuses state, external error, and request writes at the feedback limit', () => {
    const { root, runtime } = createDispatchTree({ type: 'string' });
    const issues = [{ dataPath: '', message: 'kept' }];
    dispatchSetState(root, { [FieldNodeState.Touched]: true });
    dispatchSetExternalErrors(root, issues);
    const observed: number[] = [];
    let feedbackCalls = 0;
    subscribeFieldNode(root, (event) => {
      observed.push(event.type);
      if (!(event.type & FieldNodeEventType.UpdateValue)) return;
      if (feedbackCalls < 32) {
        dispatchSetValue(root, `p${feedbackCalls++}`);
        return;
      }
      dispatchSetState(root, { [FieldNodeState.Edited]: true });
      dispatchSetSubtreeState(root, { [FieldNodeState.Edited]: true });
      dispatchClearSubtreeState(root);
      dispatchSetExternalErrors(root, [{ dataPath: '', message: 'blocked' }]);
      dispatchClearExternalErrors(root);
      dispatchRequest(root, FieldNodeRequestType.Focus);
    });

    expect(() => dispatchSetValue(root, 'go')).toThrow();
    expect(root.__state__[FieldNodeState.Touched]).toBe(true);
    expect(root.__state__[FieldNodeState.Edited]).toBeUndefined();
    expect(runtime.nodeErrors?.get(root)).toBe(issues);
    expect(observed).toHaveLength(33);
    expect(readFieldNodeRevision(root, FieldNodeEventType.UpdateState)).toBe(1);
    expect(readFieldNodeRevision(root, FieldNodeEventType.UpdateError)).toBe(1);
    expect(readFieldNodeRevision(root, FieldNodeEventType.RequestFocus)).toBe(
      0,
    );
    expect(runtime.entryDepth).toBe(0);
  });

  it('EVENT-020 ends standalone state feedback after 32 waves', () => {
    const { root } = createDispatchTree({ type: 'string' });
    let deliveries = 0;
    subscribeFieldNode(root, (event) => {
      if (!(event.type & FieldNodeEventType.UpdateState)) return;
      deliveries += 1;
      if (deliveries < 40)
        dispatchSetState(root, {
          [FieldNodeState.Touched]: deliveries % 2 === 0,
        });
    });
    expect(() =>
      dispatchSetState(root, { [FieldNodeState.Touched]: true }),
    ).toThrowError(
      expect.objectContaining({ code: FormErrorCode.FeedbackLimitExceeded }),
    );
    expect(deliveries).toBe(32);
  });

  it('EVENT-034 limits onChange nesting while retaining the last commit', () => {
    const { root, runtime } = createDispatchTree({ type: 'number' });
    let changes = 0;
    runtime.onChange = () => {
      changes += 1;
      dispatchSetValue(root, changes);
    };
    expect(() => dispatchSetValue(root, 0)).toThrow();
    expect(changes).toBe(32);
    expect(root.__outputValue__).toBe(32);
  });

  it('CONTROLS-079 refuses a callback write without starting nested feedback', () => {
    let target: DispatchTestNode | undefined;
    const report = vi.fn();
    const { root, runtime } = createDispatchTree({
      type: 'object',
      properties: {
        source: {
          type: 'string',
          controls: {
            injectTo: () => {
              if (target) dispatchSetValue(target, 'callback');
              return {};
            },
          },
        },
        target: { type: 'string' },
      },
    });
    runtime.errorReporter = { hasConsumer: () => true, report };
    dispatchMount(root, { source: 'start', target: 'old' });
    target = getDispatchChild(root, 'target');
    report.mockClear();
    dispatchSetValue(getDispatchChild(root, 'source'), 'next');
    expect(target.__outputValue__).toBe('old');
    expect(report).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        level: 'warning',
        code: FormErrorCode.WriteInObserver,
        path: '/target',
      }),
    );
    expect(runtime.entryDepth).toBe(0);
  });
});
