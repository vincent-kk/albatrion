import { expect, it, vi } from 'vitest';

import type { HeldComponent } from '../utils/graph/settleLayout/registers/heldComponent';
import { WorkingCertificates } from '../utils/graph/settleLayout/registers/WorkingCertificates';

function certificate(value: number): HeldComponent {
  return {
    value: {
      key: { declaration: '#/derived', inputs: [] },
      strategy: 'terminal',
      isFormula: false,
      value,
    },
    hasStableScalars: true,
  };
}

it('restores the first retired and rewritten certificate on failure', () => {
  const first = certificate(1);
  const later = certificate(2);
  const untouched = certificate(3);
  const installed = new Map([
    [1, first],
    [2, later],
    [3, untouched],
  ]);
  const operation = new WorkingCertificates(installed);

  operation.set(1, certificate(4));
  operation.set(2, undefined);
  operation.set(4, certificate(5));
  operation.set(1, certificate(6));
  expect(operation.size).toBe(3);
  expect(operation.has(2)).toBe(false);
  operation.undo();

  expect([...installed.keys()]).toEqual([1, 2, 3]);
  expect(installed.get(1)).toBe(first);
  expect(installed.get(2)).toBe(later);
  expect(installed.get(3)).toBe(untouched);
});

it('commits only final withdrawals and skips unchanged certificate cells', () => {
  const reused = certificate(1);
  const replacement = certificate(3);
  const installed = new Map([[1, reused], [2, certificate(2)], [3, certificate(4)]]);
  const operation = new WorkingCertificates(installed);
  const set = vi.spyOn(installed, 'set');
  try {
    operation.set(1, reused);
    expect(set).not.toHaveBeenCalled();
    operation.set(2, undefined);
    operation.set(3, undefined);
    operation.set(3, replacement);
    expect(operation.size).toBe(2);
    expect(operation.commit()).toBe(installed);
    expect([...installed.keys()]).toEqual([1, 3]);
    expect(installed.get(3)).toBe(replacement);
  } finally {
    set.mockRestore();
  }
});
