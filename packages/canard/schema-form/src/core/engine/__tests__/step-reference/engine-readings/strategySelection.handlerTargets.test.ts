import { expect, it } from 'vitest';

import { mountFieldNode } from '@/schema-form/core/surface';
import { FormErrorCode } from '@/schema-form/errors';

import { createEngine } from '../../differential-probe/engine/createEngine';
import { branch } from './fixtures/strategy/strategySchemas';
import { strategySwitchSchema } from './fixtures/strategy/strategySwitchSchema';

it.each([
  'open and write child',
  'close and write host',
  'open then write child',
] as const)(
  'resolves the handler targets for %s at the start of each firing',
  (action) => {
    const calls: unknown[] = [];
    const form = {
      name: action,
      schema: strategySwitchSchema(branch, {
        trigger: {
          type: 'number',
          controls: {
            injectTo: (value: unknown) => {
              calls.push(value);
              if (value === 2) return { '/p/x': 5 };
              if (value !== 1) return {};
              if (action === 'open and write child')
                return { '/close': false, '/p/x': 5 };
              if (action === 'close and write host')
                return { '/close': true, '/p': { x: 5 } };
              return { '/close': false };
            },
          },
        },
      }),
      data: {
        close: action !== 'close and write host',
        p: { x: 2 },
        trigger: 0,
      },
    };
    const { root } = createEngine(form);
    mountFieldNode(root, undefined, undefined, { deferValidation: true });
    calls.length = 0;
    const fire = () => root.find('/trigger')!.setValue(1);
    const isRefused = action === 'open and write child';
    if (isRefused)
      expect(fire).toThrow(
        expect.objectContaining({
          code: FormErrorCode.InjectTargetMissing,
          details: expect.objectContaining({ path: '/p/x' }),
        }),
      );
    else fire();
    if (action === 'open then write child') {
      expect(root.find('/p')?.strategy).toBe('branch');
      expect(root.find('/p/x')?.value).toBe(2);
      root.find('/trigger')!.setValue(2);
    }
    const isTerminal = action !== 'open then write child';
    expect(calls).toEqual(isTerminal ? [1] : [1, 2]);
    expect(root.find('/p')?.strategy).toBe(isTerminal ? 'terminal' : 'branch');
    expect(root.find('/p/x')?.value).toBe(isTerminal ? undefined : 5);
    expect(root.outputValue).toEqual({
      close: isTerminal,
      p: { x: isRefused ? 2 : 5 },
      trigger: isTerminal ? 1 : 2,
    });
  },
);
