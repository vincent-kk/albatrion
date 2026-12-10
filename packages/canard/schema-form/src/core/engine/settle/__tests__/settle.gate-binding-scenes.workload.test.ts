import { describe, expect, it } from 'vitest';

import { mount, at, write, chainB3 } from './fixtures/settle.gate-binding-scenes.setup';

describe('a presence gate read across references', () => {
  it('unbounded fill chain: setting grow exhausts the transition budget and keeps Source B', () => {
    const root = mount(chainB3, {});
    const result = write(root, '/grow', true);
    const observed = {
      threw: result.startsWith('threw'),
      grow: at(root, '/grow')?.source,
      chain: at(root, '/chain')?.source,
      diagnostics: {
        status: root.runtime.diagnostics.status,
        exceededBudget: Reflect.get(root.runtime.diagnostics, 'exceededBudget'),
      },
    };
    expect(observed).toEqual({
      threw: true,
      grow: true,
      chain: undefined,
      diagnostics: { status: 'degraded', exceededBudget: 'default' },
    });
  });
});
