import { createRef } from 'react';

import { act, cleanup, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { Form, type FormHandle } from '@/schema-form/components/Form';
import { SetValueOption } from '@/schema-form/core';
import { FormWarningCode } from '@/schema-form/errors';

/** Read the runtime proof without exposing it through the public node contract. */
const analysis = (handle: FormHandle) =>
  (handle.node as unknown as { runtime: { blueprint: object } }).runtime
    .blueprint;

afterEach(cleanup);

it('shares a blueprint across two mounts of the same schema object', () => {
  const schema = {
    type: 'object' as const,
    properties: { value: { type: 'string' as const } },
  };
  const formHandle = createRef<FormHandle>();
  const innerFormHandle = createRef<FormHandle>();
  render(
    <>
      <Form ref={formHandle} jsonSchema={schema}>
        <span />
      </Form>
      <Form ref={innerFormHandle} jsonSchema={schema}>
        <span />
      </Form>
    </>,
  );
  expect(formHandle.current!.node).not.toBe(innerFormHandle.current!.node);
  expect(analysis(formHandle.current!)).toBe(analysis(innerFormHandle.current!));
});

it('delivers blueprint warnings to both forms sharing the authored object', () => {
  const schema = { type: 'object' as const, dependentSchemas: {} };
  const first = vi.fn();
  const second = vi.fn();
  render(
    <>
      <Form jsonSchema={schema} onError={first}>
        <span />
      </Form>
      <Form jsonSchema={schema} onError={second}>
        <span />
      </Form>
    </>,
  );
  for (const collector of [first, second])
    expect(collector).toHaveBeenCalledWith(
      expect.objectContaining({
        code: FormWarningCode.DependentSchemasIgnoredForForm,
      }),
    );
});

it('does not share structurally equal authored objects', () => {
  const formHandle = createRef<FormHandle>();
  const innerFormHandle = createRef<FormHandle>();
  render(
    <>
      <Form ref={formHandle} jsonSchema={{ type: 'string' }} />
      <Form ref={innerFormHandle} jsonSchema={{ type: 'string' }} />
    </>,
  );
  expect(analysis(formHandle.current!)).not.toBe(analysis(innerFormHandle.current!));
});

it('rebuilds only its own tree while another form reset preserves the old blueprint', () => {
  const schema = {
    type: 'object' as const,
    properties: { value: { type: 'string' as const } },
  };
  const formHandle = createRef<FormHandle>();
  const innerFormHandle = createRef<FormHandle>();
  render(
    <>
      <Form ref={formHandle} jsonSchema={schema}>
        <span />
      </Form>
      <Form ref={innerFormHandle} jsonSchema={schema}>
        <span />
      </Form>
    </>,
  );
  const old = analysis(formHandle.current!);
  const otherRoot = innerFormHandle.current!.node;
  act(() => formHandle.current!.rebuild());
  expect(analysis(formHandle.current!)).not.toBe(old);
  expect(analysis(innerFormHandle.current!)).toBe(old);
  act(() => innerFormHandle.current!.reset());
  expect(innerFormHandle.current!.node).toBe(otherRoot);
  expect(analysis(innerFormHandle.current!)).toBe(old);
  act(() => innerFormHandle.current!.rebuild());
  expect(innerFormHandle.current!.node).not.toBe(otherRoot);
  expect(analysis(innerFormHandle.current!)).not.toBe(old);
});

it.each([undefined, 0])(
  'forwards the rebuild override while protecting a supplied target (%s)',
  (savedTarget) => {
    const ref = createRef<FormHandle>();
    const data = {
      source: 2,
      ...(savedTarget !== undefined && { target: savedTarget }),
    };
    const schema = {
      type: 'object' as const,
      properties: {
        source: { type: 'number' as const, default: 2 },
        target: {
          type: 'number' as const,
            controls: { derived: '../source * 2' },
        },
      },
    };
    render(
      <Form
        ref={ref}
        jsonSchema={schema}
        defaultValue={data}
        disableAutomaticWrites
      >
        <span />
      </Form>,
    );
    expect(ref.current!.getValue()).toEqual(data);
    act(() => ref.current!.rebuild(SetValueOption.EnableAutomaticWrites));
    expect(ref.current!.getValue()).toEqual({ source: 2, target: savedTarget ?? 4 });
  },
);

it('rebuild observes an explicit mutation of the same authored schema object', () => {
  const schema = {
    type: 'object' as const,
    properties: { value: { type: 'string' as const } } as Record<
      string,
      { type: 'string' | 'number'; default?: number }
    >,
  };
  const ref = createRef<FormHandle>();
  render(
    <Form ref={ref} jsonSchema={schema}>
      <span />
    </Form>,
  );
  expect(ref.current!.findNode('/added')).toBeNull();
  schema.properties.added = { type: 'number', default: 7 };
  act(() => ref.current!.rebuild());
  expect(ref.current!.findNode('/added')!.value).toBe(7);
});
