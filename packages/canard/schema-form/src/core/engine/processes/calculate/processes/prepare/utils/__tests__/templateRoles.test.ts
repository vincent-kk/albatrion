import { expect, it } from 'vitest';

import { blueprint } from '../../../../../compile';
import type { Graph } from '../../../../structures/graph/types/graph';
import { buildGraphInput } from '../buildGraphInput';
import { compileGraph } from '../compileGraph';

const NUMBER = { type: 'number' };
const use = (active?: string) => ({
  $ref: '#/$defs/N',
  ...(active && { controls: { active } }),
});

/**
 * A row owns every number of its template, a region leaves the first one to the property that opens it. `freeRanges` keeps
 * the start of a given up range by template alone, so a template used in both ways would give a row a number too few.
 */
it.each([
  ['without a condition', undefined],
  ['with a condition', '../v === 1'],
])('uses no template both for rows and below a recursive property: %s', (_, active) => {
  const compiled = compileGraph(
    buildGraphInput(
      blueprint({
        type: 'object',
        properties: { one: use(), many: { type: 'array', items: use() } },
        $defs: {
          N: {
            type: ['object', 'null'],
            properties: {
              v: NUMBER,
              next: use(active),
              rows: { type: 'array', items: use(active) },
              pair: { type: 'array', prefixItems: [use(), NUMBER] },
            },
          },
        },
      } as unknown as Parameters<typeof blueprint>[0]),
    ),
  );
  if (typeof compiled === 'string') throw new Error(compiled);
  const rows = new Set<Graph>();
  const regions = new Set<Graph>();
  for (const { template, prefix, propertyRegions } of compiled.facts.keys()) {
    for (const row of template) if (row) rows.add(row);
    for (const tuple of prefix) for (const row of tuple ?? []) rows.add(row);
    for (const region of propertyRegions?.values() ?? []) regions.add(region);
  }
  expect(rows.size).toBeGreaterThan(0);
  expect(regions.size).toBeGreaterThan(0);
  expect([...rows].filter((graph) => regions.has(graph))).toEqual([]);
});
