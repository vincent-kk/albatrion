
import { act, cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { Form, type JSONSchema, VirtualizationBackfill, type VirtualizationPlaceholderProps } from '@/schema-form';
import { MockIntersectionObserver, type IdleCallback, idleQueue } from './fixtures/arrays-and-scale.setup';

afterEach(cleanup);

const largeSchema: JSONSchema = {
  type: 'object',
  properties: Object.fromEntries(
    Array.from({ length: 100 }, (_, index) => [
      `f${('' + index).padStart(3, '0')}`,
      { type: 'string' },
    ]),
  ),
};

/** Decorative stand-in drawn while a field is deferred.
 * @param props - Reserved height supplied by the virtualization layer.
 * @returns A marker element with that height. */
const FieldSkeleton = ({ height }: VirtualizationPlaceholderProps) => (
  <div data-testid="skeleton" style={{ height }} />
);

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

it('virtualization defers off-screen fields and mounts them near the viewport or on idle', async () => {
  // prettier-ignore
  const largeForms = <>
<Form jsonSchema={largeSchema} virtualization />
// or with options:
<Form
  jsonSchema={largeSchema}
  virtualization={{
    threshold: 30,       // gate a branch only when it has >= 30 children
    eagerCount: 20,      // mount the leading 20 fields immediately
    rootMargin: '100%',  // IntersectionObserver margin — px or % only
    backfill: VirtualizationBackfill.Idle,  // or .None: reveal only on scroll/commands
    estimateHeight: 40,  // placeholder height px, or (node) => number
    Placeholder: FieldSkeleton,             // optional visual fill
  }}
/>
</>;
  const view = render(largeForms);
  await act(async () => {});

  expect(screen.getAllByRole('textbox')).toHaveLength(40);
  expect(screen.getAllByTestId('skeleton')).toHaveLength(80);
  expect(MockIntersectionObserver.instances.length).toBeGreaterThan(0);

  const observer = MockIntersectionObserver.instances.find(
    (instance) => instance.observed.size > 0,
  )!;
  const [placeholder] = [...observer.observed];
  await act(async () => {
    observer.intersect(placeholder);
  });
  expect(screen.getAllByRole('textbox').length).toBeGreaterThan(40);

  while (idleQueue.length > 0)
    await act(async () => {
      for (const callback of idleQueue.splice(0))
        callback({ didTimeout: false, timeRemaining: () => 50 });
    });
  expect(screen.getAllByRole('textbox')).toHaveLength(200);
  expect(screen.queryAllByTestId('skeleton')).toHaveLength(0);
  expect(within(view.container).getAllByRole('textbox')).toHaveLength(200);
});
