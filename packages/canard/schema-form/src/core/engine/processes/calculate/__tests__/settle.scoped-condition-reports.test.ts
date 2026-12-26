import { expect, it } from 'vitest';

import { makeFieldNodeTree } from '@/schema-form/core/__tests__/makeFieldNodeTree';
import { mountFieldNode, setContext } from '@/schema-form/core/surface';
import { FormErrorCode } from '@/schema-form/errors';
import type { PendingFormErrorRecord } from '@/schema-form/errors';

import { step } from '../../../__tests__/step-reference/step';

it.each([false, true])(
  'delivers ordinary and raw-target gate failures independently (second target=%s)',
  (secondTarget) => {
    const schema = {
      type: 'object',
      properties: {
        p: { type: ['string', 'number'] },
        q: { type: ['string', 'number'] },
        flag: { type: 'string' },
      },
      allOf: [
        {
          controls: { active: '@.permit((./p), (./q))' },
          properties: {
            p: { type: 'number' },
            ...(secondTarget && { q: { type: 'number' } }),
            flag: { options: { omitEmpty: false } },
          },
        },
      ],
    };
    const reports: PendingFormErrorRecord[] = [];
    const { root } = makeFieldNodeTree(schema, {
      errorReporter: {
        hasConsumer: () => true,
        report: (report) => {
          if (report.code === FormErrorCode.ExpressionThrew)
            reports.push(report);
        },
      },
    });
    const value = { p: '2', q: '3', flag: 'visible' };
    const context = { permit: () => true };
    let reference = step(schema, undefined, { kind: 'load', value, context });
    setContext(root, context);
    mountFieldNode(root, value);
    expect.soft(root.outputValue).toEqual(reference.readings.get('')?.output);
    expect.soft(reports).toHaveLength(reference.failures?.length ?? 0);

    const throwing = {
      permit(p: unknown, q: unknown) {
        if (typeof p === 'string' || (secondTarget && typeof q === 'string'))
          throw new Error('text input');
        return true;
      },
    };
    reference = step(schema, reference.state, {
      kind: 'context',
      value: throwing,
    });
    expect(() => setContext(root, throwing)).toThrow();
    expect.soft(root.outputValue).toEqual(reference.readings.get('')?.output);
    expect.soft(reports).toHaveLength(reference.failures?.length ?? 0);
    expect
      .soft(reports.map(({ details }) => details?.targetPath ?? '').sort())
      .toEqual(secondTarget ? ['', '/p', '/q'] : ['', '/p']);
    const delivered = reports.length;
    reference = step(schema, reference.state, {
      kind: 'context',
      value: context,
    });
    setContext(root, context);
    expect.soft(root.outputValue).toEqual(reference.readings.get('')?.output);
    expect(reports).toHaveLength(delivered + (reference.failures?.length ?? 0));
  },
);
