import { afterEach, expect, it, vi } from 'vitest';

import { createDispatchTree } from '../../__tests__/fixtures/createDispatchTree';
import { dispatchMount, dispatchSetValue } from '../../write';
import { getDispatchNode } from './fixtures/getDispatchNode';

it('keeps a detached instance in the host without capturing latent source', () => {
  const { root } = createDispatchTree({
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      value: { type: 'string', controls: { active: '../open' } },
    },
  });
  dispatchMount(root, { open: true, value: 'held' });
  const old = getDispatchNode(root, 'value');
  dispatchSetValue(getDispatchNode(root, 'open'), false);
  expect(old.isDetached).toBe(true);
  dispatchSetValue(getDispatchNode(root, 'open'), true);
  expect(getDispatchNode(root, 'value')).not.toBe(old);
  expect(getDispatchNode(root, 'value').source).toBe('held');
});

it('does not retain an entry whose effective exit policy clears its source', () => {
  const { root } = createDispatchTree({
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      value: {
        type: 'string',
        controls: { active: '../open', unsetOnInactive: true },
      },
    },
  });
  dispatchMount(root, { open: true, value: 'cleared' });
  getDispatchNode(root, 'value');
  dispatchSetValue(getDispatchNode(root, 'open'), false);
  dispatchSetValue(getDispatchNode(root, 'open'), true);
  expect(getDispatchNode(root, 'value').source).toBeUndefined();
});

it('retains the shared source across same-name declarations and their defaults', () => {
  const { root } = createDispatchTree({
    type: 'object',
    properties: { kind: { type: 'string' } },
    oneOf: [
      {
        controls: { active: './kind === "string"' },
        properties: { value: { type: 'string' } },
      },
      {
        controls: { active: './kind === "number"' },
        properties: { value: { type: 'number', default: 7 } },
      },
    ],
  });
  dispatchMount(root, { kind: 'string', value: 'first' });
  getDispatchNode(root, 'value');
  dispatchSetValue(getDispatchNode(root, 'kind'), 'number');
  getDispatchNode(root, 'value');
  dispatchSetValue(getDispatchNode(root, 'kind'), 'none');
  dispatchSetValue(getDispatchNode(root, 'kind'), 'string');
  expect(getDispatchNode(root, 'value').source).toBe('first');
  dispatchSetValue(getDispatchNode(root, 'kind'), 'number');
  expect(getDispatchNode(root, 'value').source).toBe('first');
});

afterEach(() => vi.restoreAllMocks());
