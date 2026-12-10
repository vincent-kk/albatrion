
import { act, cleanup, fireEvent } from '@testing-library/react';
import { flushSync } from 'react-dom';
import { afterEach, expect, it, vi } from 'vitest';

import { advanceValidationFrame } from '@/schema-form/__tests__/helpers/advanceValidationFrame';
import { FieldNodeState } from '@/schema-form/core';

import { createStateDeliveryForm } from './helpers/createStateDeliveryForm';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('updates group visibility without rendering the frame or input on Touched-only deliveries', () => {
  const view = createStateDeliveryForm();
  expect(view.getByTestId('visibility').textContent).toBe('hidden');
  act(() => view.node.setState({ [FieldNodeState.Touched]: true }));
  expect(view.getByTestId('visibility').textContent).toBe('visible');
  expect(view.getByTestId('message').textContent).toBe('Issue');
  expect(view.frames).toHaveBeenCalledTimes(0);
  expect(view.inputs).toHaveBeenCalledTimes(0);

  act(() => view.node.setState({ [FieldNodeState.Touched]: false }));
  expect(view.getByTestId('visibility').textContent).toBe('hidden');
  expect(view.getByTestId('message').textContent).toBe('');
  expect(view.frames).toHaveBeenCalledTimes(0);
  expect(view.inputs).toHaveBeenCalledTimes(0);
});

it('renders the pristine field frame exactly once for its first edit', async () => {
  const view = createStateDeliveryForm(false);
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', false);
  flushSync(() => view.change('typed'));
  await new Promise((resolve) => setTimeout(resolve, 30));
  expect(view.node.value).toBe('typed');
  expect(
    view.frames.mock.calls.filter(([props]) => props.path === '/field'),
  ).toHaveLength(1);
  expect(view.inputs).toHaveBeenCalledTimes(1);
});

it('marks Touched after blur and shows the group error without rendering its frame', async () => {
  const view = createStateDeliveryForm();
  fireEvent.blur(view.container.querySelector('input')!);
  await advanceValidationFrame();
  expect(view.node.state[FieldNodeState.Touched]).toBe(true);
  expect(view.getByTestId('visibility').textContent).toBe('visible');
  expect(view.getByTestId('message').textContent).toBe('Issue');
  expect(view.frames).toHaveBeenCalledTimes(0);
  expect(view.inputs).toHaveBeenCalledTimes(0);
});
