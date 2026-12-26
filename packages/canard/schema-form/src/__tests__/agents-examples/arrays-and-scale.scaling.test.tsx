import { createRef } from 'react';

import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { type ArrayNode, FieldNodeEventType, Form, type FormHandle } from '@/schema-form';
import { rowsDefinition, bulkSchema, MockIntersectionObserver, type IdleCallback, idleQueue } from './fixtures/arrays-and-scale.setup';

afterEach(cleanup);

it('one setValue or one batch notifies the array node once while a push loop notifies per call', async () => {
  const formRef = createRef<FormHandle<typeof bulkSchema>>();
  render(
    <Form
      ref={formRef}
      jsonSchema={bulkSchema}
      fieldInputDefinitions={rowsDefinition}
    />,
  );
  await act(async () => {});
  const arrayNode = formRef.current!.findNode('/items') as ArrayNode;

  let deliveries = 0;
  let createCalls = 0;
  let deliveriesAfterLoop = -1;
  /** Each call yields new data so the second write is a real change; the 101st call opens the setValue pass. */
  const createItem = (_index: number) => {
    createCalls++;
    if (createCalls === 101) deliveriesAfterLoop = deliveries;
    return { id: createCalls };
  };
  const unsubscribe = arrayNode.subscribe(() => {
    deliveries++;
  });

  act(() => {
    // prettier-ignore
    {
// ❌ notifies 100 times
for (let index = 0; index < 100; index++) arrayNode.push(createItem(index));

// ✅ notifies once per affected node
formRef.current
  ?.findNode('/items')
  ?.setValue(Array.from({ length: 100 }, (_, index) => createItem(index)));
    }
  });
  expect(deliveriesAfterLoop).toBe(100);
  expect(deliveries - deliveriesAfterLoop).toBe(1);
  expect(arrayNode.value).toHaveLength(100);

  const beforeBatch = deliveries;
  act(() => {
    arrayNode.batch(() => {
      for (let index = 0; index < 100; index++) arrayNode.push(createItem(index));
    });
  });
  expect(deliveries - beforeBatch).toBe(1);
  expect(arrayNode.value).toHaveLength(200);
  unsubscribe();
  expect(FieldNodeEventType.UpdateValue).toBeGreaterThan(0);
});

beforeEach(() => {
  MockIntersectionObserver.instances = [];
  idleQueue.length = 0;
  vi.stubGlobal('IntersectionObserver', MockIntersectionObserver);
  vi.stubGlobal('requestIdleCallback', (callback: IdleCallback) => {
    idleQueue.push(callback);
    return idleQueue.length;
  });
  vi.stubGlobal('cancelIdleCallback', () => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
});
