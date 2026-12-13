import { Profiler, useState } from 'react';

import { act } from '@testing-library/react';
import { flushSync } from 'react-dom';
import { afterEach, expect, it } from 'vitest';

import { type FieldInputProps, FieldNodeEventType, Form, type JSONSchema } from '@/schema-form';

import { type FormHarness, renderForm } from '../renderForm';

let form: FormHarness;
afterEach(() => form?.unmount());

/** Render a real subscription per field and count commits above the whole group. */
async function mountSubscribers(count: number) {
  let commits = 0;
  let bump = () => {};
  const Sibling = () => {
    const [value, setValue] = useState(0);
    bump = () => setValue((old) => old + 1);
    return <output data-sibling>{value}</output>;
  };
  const Input = ({ path, value }: FieldInputProps) => (
    <input id={path} value={value ?? ''} readOnly />
  );
  const properties = Object.fromEntries(
    Array.from({ length: count }, (_, index) => [
      `f${index}`,
      { type: 'number' },
    ]),
  );
  const initial = Object.fromEntries(
    Array.from({ length: count }, (_, index) => [`f${index}`, 0]),
  );
  form = await renderForm({ type: 'object', properties } as JSONSchema, {
    defaultValue: initial,
    fieldInputDefinitions: [{ test: { type: 'number' }, Component: Input }],
    children: (
      <Profiler
        id="subscribers"
        onRender={() => {
          commits++;
        }}
      >
        <Form.Field />
        <Sibling />
        <button type="button" onClick={() => writeAll()}>
          write
        </button>
      </Profiler>
    ),
  });
  const nodes = Array.from(
    { length: count },
    (_, index) => form.node(`/f${index}`)!,
  );
  const writeAll = () => nodes.forEach((node) => node.setValue(1));
  const before = commits;
  return {
    writeAll,
    nodes,
    bump: () => bump(),
    commits: () => commits - before,
    assertDOM: () => {
      const fields = form.container.querySelectorAll('input');
      expect(fields.length).toBe(count);
      expect(Array.from(fields).filter((field) => field.value !== '1')).toEqual(
        [],
      );
    },
  };
}

it('EVENT-002 한 React 클릭의 1,000개 쓰기가 한 커밋에서 모든 입력에 반영된다', async () => {
  const probe = await mountSubscribers(1000);
  await form.user.click(form.container.querySelector('button')!);
  probe.assertDOM();
  expect(probe.commits()).toBe(1);
}, 60000);

it('EVENT-002 act 밖 네이티브 클릭의 1,000개 쓰기가 한 커밋으로 반영된다', async () => {
  const probe = await mountSubscribers(1000);
  const button = document.createElement('button');
  button.addEventListener('click', probe.writeAll);
  button.click();
  await form.flush();
  probe.assertDOM();
  expect(probe.commits()).toBe(1);
}, 60000);

it('EVENT-004 batch의 1,000개 쓰기는 한 통지 순회와 한 React 커밋으로 반영된다', async () => {
  const probe = await mountSubscribers(1000);
  const deliveries: string[] = [];
  const stops = [form.handle.node!, ...probe.nodes].map((node) =>
    node.subscribe((event) => {
      if (event.type & FieldNodeEventType.UpdateValue)
        deliveries.push(node.path);
    }),
  );
  await act(async () => form.handle.node!.batch(probe.writeAll));
  stops.forEach((stop) => stop());
  expect(deliveries).toEqual(['', ...probe.nodes.map((node) => node.path)]);
  probe.assertDOM();
  expect(probe.commits()).toBe(1);
}, 60000);

it('EVENT-007 10,000개 구독 필드의 루트 전체 쓰기 뒤 DOM에 이전 값이 남지 않는다', async () => {
  const probe = await mountSubscribers(10000);
  await form.setValue(
    Object.fromEntries(probe.nodes.map((node) => [node.name, 1])),
  );
  probe.assertDOM();
}, 120000);

it('EVENT-007 revision 일괄 증가 뒤 파동 중 flushSync에서도 1,000개 필드의 최종 DOM이 일치한다', async () => {
  const probe = await mountSubscribers(1000);
  const stop = probe.nodes[0].subscribe((event) => {
    if (event.type & FieldNodeEventType.UpdateValue) flushSync(probe.bump);
  });
  await act(async () => form.handle.node!.batch(probe.writeAll));
  stop();
  probe.assertDOM();
}, 60000);

it('EVENT-002 flushSync 없는 한 핸들러의 1,000개 필드 변경은 한 React 커밋이다', async () => {
  const probe = await mountSubscribers(1000);
  await act(async () => probe.writeAll());
  probe.assertDOM();
  expect(probe.commits()).toBe(1);
}, 60000);

// 1,000 independent subscriptions exercise fan-out and commit coalescing; mount scale
// is separate from this notification contract and is covered by the root-write case.
it('EVENT-002 1,000개 동기 구독 필드의 한 핸들러 변경이 한 React 커밋으로 배달된다', async () => {
  const probe = await mountSubscribers(1000);
  await act(async () => form.handle.node!.batch(probe.writeAll));
  probe.assertDOM();
  expect(probe.commits()).toBe(1);
}, 120000);
