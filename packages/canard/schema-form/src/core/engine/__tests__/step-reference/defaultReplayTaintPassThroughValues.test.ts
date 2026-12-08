import { expect, it } from 'vitest';

import { buildDefaultReplay } from './fixtures/defaultReplay/buildDefaultReplay';

it('records a projected object returned unchanged by the output masks', async () => {
  const run = await buildDefaultReplay('current');
  const { modelValueAudit } = run({
    schema: { type: 'object', properties: { n: { type: 'number' } } },
    value: { n: 3 },
  }, undefined, { taint: true, auditModelValues: true });
  expect(modelValueAudit?.returns.projectValue ?? 0).toBeGreaterThan(0);
  const anchors = modelValueAudit?.anchors ?? {};
  expect(Object.keys(anchors)).toContain('core/engine/settle/solve/utils/projection/projectValue.ts:1');
  expect(modelValueAudit?.containers).toStrictEqual([]);
});
