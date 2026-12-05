import { expect, it } from 'vitest';

import { captureCheckpointChurn } from './fixtures/captureCheckpointChurn';

it.each(['extent', 'withdrawal'] as const)('reclaims occupied directory storage after %s churn', (kind) => {
  const { samples, lifetimes } = captureCheckpointChurn(kind);
  console.info('CHECKPOINT_CHURN', JSON.stringify({ kind, samples, lifetimes }));
  expect(samples).toHaveLength(3);
  const [first] = samples;
  if (kind === 'extent') {
    expect(samples).toEqual([first, first, first]);
    return;
  }
  expect(lifetimes).toBeGreaterThan(1);
  const cells = ({ rows, publication, children, links }: (typeof samples)[number]) =>
    [rows.cells, publication.cells, children.cells, links.cells];
  expect(samples.map(cells)).toEqual([cells(first), cells(first), cells(first)]);
  for (const { rows, publication, children, links } of samples) {
    expect(rows.pages).toBe(1);
    expect(children.pages).toBe(1);
    // The two newly issued lifetimes may occupy a second numeric block.
    expect(publication.pages).toBeLessThanOrEqual(3);
    expect(publication.height).toBeLessThanOrEqual(2);
    expect(links.pages).toBeLessThanOrEqual(2);
  }
});
