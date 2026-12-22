import { readRetiredObservation } from '@/schema-form/core/__tests__/fixtures/readRetiredObservation';

import { expect, it } from 'vitest';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import type { BlueprintSchema } from '../../../structures/blueprint';
import { dispatchInsert, dispatchMount, dispatchSetValue } from '../../dispatch';
import { readFieldNodeInactiveValues } from '../processes/reflect';
import { getDispatchNode } from './fixtures/getDispatchNode';

it.each([
  { kind: 'string', terminal: true, candidateHost: false },
  { kind: 'number', terminal: true, candidateHost: false },
  { kind: 'object', terminal: false, candidateHost: false },
  { kind: 'object', terminal: true, candidateHost: false },
  { kind: 'array', terminal: false, candidateHost: false },
  { kind: 'array', terminal: true, candidateHost: false },
  { kind: 'string', terminal: true, candidateHost: true },
  { kind: 'number', terminal: true, candidateHost: true },
  { kind: 'object', terminal: false, candidateHost: true },
  { kind: 'object', terminal: true, candidateHost: true },
  { kind: 'array', terminal: false, candidateHost: true },
  { kind: 'array', terminal: true, candidateHost: true },
])(
  'keeps base undeclared-tail sources for $kind terminal=$terminal candidateHost=$candidateHost',
  ({ kind, terminal, candidateHost }) => {
    const item: BlueprintSchema = {
      ...(kind === 'object'
        ? { type: 'object', properties: { v: { type: 'string' } } }
        : kind === 'array'
          ? { type: 'array', items: { type: 'string' } }
          : kind === 'number'
            ? { type: 'number' }
            : { type: 'string' }),
      ...(kind === 'object' || kind === 'array'
        ? { options: { terminal } }
        : {}),
      controls: { active: '../../open' },
    };
    const candidate: BlueprintSchema = {
      type: 'object',
      allOf: [
        { controls: { active: false }, properties: { x: { type: 'number' } } },
        { controls: { active: false }, properties: { x: { type: 'string' } } },
      ],
    };
    const { root } = createDispatchTree({
      type: 'object',
      properties: {
        open: { type: 'boolean' },
        list: {
          type: 'array',
          prefixItems: candidateHost ? [candidate, item] : [item],
        },
      },
    });
    const kept =
      kind === 'object'
        ? { v: 'kept' }
        : kind === 'array'
          ? ['kept']
          : kind === 'number'
            ? 37
            : 'kept';
    const replacement =
      kind === 'object'
        ? { v: 'new' }
        : kind === 'array'
          ? ['new']
          : kind === 'number'
            ? 71
            : 'new';
    const prefix = candidateHost ? [{}] : [];
    dispatchMount(root, { open: true, list: [...prefix, kept, 'tail'] });
    const list = getDispatchNode(root, 'list');
    expect(readRetiredObservation(list.blueprintNode, 'hasCandidateDescendants') === true).toBe(
      candidateHost,
    );
    dispatchSetValue(getDispatchNode(root, 'open'), false);
    const index = candidateHost ? 1 : 0;
    dispatchInsert(list, index, replacement);
    const path = '/list/' + index;
    const sourcePath = kind === 'object' && !terminal ? path + '/v' : path;
    const value = kind === 'object' && !terminal ? 'new' : replacement;
    expect(readFieldNodeInactiveValues(root)).toEqual([
      { path: sourcePath, value },
    ]);
    expect(root.__outputValue__).toEqual({
      open: false,
      list: [
        ...prefix,
        kind === 'object' ? {} : kind === 'array' ? [] : null,
        kept,
        'tail',
      ],
    });
  },
);
