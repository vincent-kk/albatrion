import { Profiler, createRef } from 'react';

import { act, cleanup, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { Form, type FormHandle } from '@/schema-form/components/Form';
import { ValidationMode, isArrayNode } from '@/schema-form/core';

import { INPUT_TRACKING_EVENTS } from './fixtures/trackerCounts.setup';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it('F-E preserves 201 array-push-remove-100 commits and reads the next Refresh in one snapshot', () => {
  const ref = createRef<FormHandle>();
  const commits = vi.fn();
  render(
    <Profiler id="array-push-remove-100" onRender={commits}>
      <Form
        ref={ref}
        validationMode={ValidationMode.None}
        jsonSchema={{
          type: 'object',
          properties: {
            items: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  name: { type: 'string' },
                  active: { type: 'boolean' },
                },
              },
            },
          },
        }}
      />
    </Profiler>,
  );
  const node = ref.current!.findNode('/items')!;
  if (!isArrayNode(node)) throw new Error('Expected an array input');
  const revision = vi.spyOn(node, 'revision');
  for (let index = 0; index < 100; index++)
    act(() =>
      node.push({
        id: `s-${index}`,
        name: `item-${index}`,
        active: index % 2 === 0,
      }),
    );
  for (let index = 99; index >= 0; index--) act(() => node.remove(index));
  expect(node.value).toEqual([]);
  expect(commits).toHaveBeenCalledTimes(201);
  act(() => ref.current!.refresh('/items'));
  expect(revision).toHaveBeenCalledWith(INPUT_TRACKING_EVENTS);
});
