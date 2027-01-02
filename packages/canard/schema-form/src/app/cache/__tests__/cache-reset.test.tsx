import { createRef } from 'react';
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { Form, type FormHandle } from '@/schema-form/components/Form';
const analysis = (handle: FormHandle) => (handle.node as unknown as { runtime: { blueprint: object } }).runtime.blueprint;
afterEach(cleanup);
it('mounts a fresh blueprint after CacheManager.reset without changing a live form', async () => {
  const { CacheManager } = await import('../utils/CacheManager');
  const schema = { type: 'string' as const };
  const formHandle = createRef<FormHandle>();
  const innerFormHandle = createRef<FormHandle>();
  render(<Form ref={formHandle} jsonSchema={schema} />);
  const old = analysis(formHandle.current!);
  CacheManager.reset();
  render(<Form ref={innerFormHandle} jsonSchema={schema} />);
  expect(analysis(formHandle.current!)).toBe(old);
  expect(analysis(innerFormHandle.current!)).not.toBe(old);
});
