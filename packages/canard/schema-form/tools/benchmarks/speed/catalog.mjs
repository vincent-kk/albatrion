import assert from 'node:assert/strict';

import { arrayScenarios } from './arrayScenarios.mjs';
import { coreScenarios } from './coreScenarios.mjs';
import { featureScenarios } from './featureScenarios.mjs';
import { digest } from './io.mjs';
import { protocol } from './protocol.mjs';

/** Catalog order determines the first alternating round. */
export const catalog = {
  ...coreScenarios,
  ...arrayScenarios,
  ...featureScenarios,
};
const scenarios = Object.keys(catalog);
assert.equal(scenarios.length, 32);

/** Expand a run mode into an ordered, unique set of cells. */
export function selectCells(mode, requested = []) {
  assert.ok(Object.hasOwn(protocol.budgetsMs, mode), 'Unknown mode');
  if (mode !== 'focus') {
    assert.equal(requested.length, 0, 'Named cells require focus mode');
    return scenarios.flatMap((id) =>
      protocol.widths
        .slice(0, mode === 'full' ? 4 : 3)
        .map((width) => ({ id, width })),
    );
  }
  const cells = requested.length ? requested : ['leaf-write=256'];
  assert.equal(new Set(cells).size, cells.length, 'Repeated cell');
  return cells.map((cell) => {
    const [id, width, extra] = cell.split('=');
    assert.ok(
      extra === undefined &&
        Object.hasOwn(catalog, id) &&
        protocol.widths.includes(Number(width)),
      'Unknown cell: ' + cell,
    );
    return { id, width: Number(width) };
  });
}

/** Return a stable identifier and initial order for this scenario and width. */
export function describeCell({ id, width }) {
  const scenario = catalog[id](width);
  const inputHash = digest(
    JSON.stringify([scenario.input, String(catalog[id])], (_, value) =>
      typeof value === 'function' ? String(value) : value,
    ),
  );
  const order = (scenarios.indexOf(id) + protocol.widths.indexOf(width)) % 2;
  return {
    series: protocol.series,
    id,
    scenarioVersion: 1,
    width,
    inputHash,
    reach: scenario.reach,
    order,
  };
}
