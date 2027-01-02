import { expect, it } from 'vitest';

import { FORMS, TARGETS } from './fixtures/liveWholeCases';
import { observeLiveWholeWriteExit } from './fixtures/observeLiveWholeWriteExit';

it('keeps named live values through an exit', () => {
  for (const scenario of ['single rule', 'repeat exit', 'caller'] as const) {
    const merged = observeLiveWholeWriteExit(scenario, 'own path', 'Merge');
    expect(merged.retained, scenario).toEqual([
      { path: '/o/y', value: 'latest' },
    ]);
    expect(merged.diagnostics).toEqual([]);
    for (const target of TARGETS)
      for (const form of FORMS)
        expect
          .soft(
            observeLiveWholeWriteExit(scenario, target, form),
            `${scenario} / ${target} / ${form}`,
          )
          .toEqual(
            scenario === 'repeat exit' && form !== 'Merge'
              ? { ...merged, retained: [{ path: '/o/y', value: 'new' }] }
              : merged,
          );
  }
});

it.each([
  'omitted sibling',
  'nested object',
  'array parent',
  'schema default',
  'lower rank',
  'appearance fill',
] as const)('keeps path and settlement parity for %s', (scenario) => {
  const merged = observeLiveWholeWriteExit(scenario, 'own path', 'Merge');
  const path =
    scenario === 'nested object'
      ? '/o/n/m/y'
      : scenario === 'array parent'
        ? '/o'
        : '/o/y';
  expect(merged.retained).toEqual([
    {
      path,
      value:
        scenario === 'array parent'
          ? ['latest']
          : scenario === 'lower rank'
            ? 'lower'
            : 'latest',
    },
    ...(scenario === 'omitted sibling' ? [{ path: '/o/z', value: 'z0' }] : []),
  ]);
  expect(merged.diagnostics).toEqual([]);
  for (const target of TARGETS)
    for (const form of FORMS)
      expect
        .soft(
          observeLiveWholeWriteExit(scenario, target, form),
          `${target} / ${form}`,
        )
        .toEqual(
          scenario === 'omitted sibling' && target !== 'own path'
            ? { ...merged, retained: [{ path: '/o/y', value: 'latest' }] }
            : merged,
        );
});
