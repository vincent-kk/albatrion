import { createRef } from 'react';

import { act, cleanup, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { Form, type FormHandle } from '@/schema-form/components/Form';
import {
  FieldNodeEventType,
  SetValueOption,
  ValidationMode,
  readFieldNodeRefreshCause,
  writeFieldNodeInput,
} from '@/schema-form/core';

afterEach(cleanup);

it.each(['own', 'mixed', 'other-reaction', 'command'] as const)(
  'delivers the original request cause for %s',
  (scenario) => {
    const ref = createRef<FormHandle>();
    render(
      <Form
        ref={ref}
        jsonSchema={{
          type: 'object',
          properties: {
            text: {
              type: 'string',
              controls: {
                injectTo: (value) =>
                  value === 'abㅎ'
                    ? {
                        '.': 'ABㅎ',
                        ...(scenario === 'other-reaction' && {
                          '../peer': 'trigger',
                        }),
                      }
                    : {},
              },
            },
            peer: {
              type: 'string',
              controls: {
                injectTo: (value) =>
                  value === 'trigger' ? { '../text': 'PEER' } : {},
              },
            },
          },
        }}
        defaultValue={{ text: 'AB', peer: 'idle' }}
        validationMode={ValidationMode.None}
      />,
    );
    const node = ref.current?.findNode('/text');
    if (!node) throw new Error('Expected a live text field');
    const causes = vi.fn();
    const unsubscribe = node.subscribe((event) => {
      if (event.type & FieldNodeEventType.RequestRefresh)
        causes(readFieldNodeRefreshCause(event)?.lifetime ?? null);
    });
    const lifetime = { active: true };
    act(() =>
      node.batch(() => {
        writeFieldNodeInput(node, 'abㅎ', SetValueOption.Overwrite, lifetime);
        if (scenario === 'mixed') node.setValue('other');
        if (scenario === 'command') ref.current?.refresh('/text');
      }),
    );
    expect(node.value).toBe(
      scenario === 'mixed'
        ? 'other'
        : scenario === 'other-reaction'
          ? 'PEER'
          : 'ABㅎ',
    );
    expect(causes.mock.calls.map(([cause]) => cause)).toEqual(
      scenario === 'command'
        ? [null, null]
        : [scenario === 'own' ? lifetime : null],
    );
    unsubscribe();
  },
);
