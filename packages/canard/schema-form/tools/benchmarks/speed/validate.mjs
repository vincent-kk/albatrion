// CLI entry and shared record validator; every summary must be derivable from raw slots.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

import { describeCell, selectCells } from './catalog.mjs';
import { readJson } from './io.mjs';
import { protocol } from './protocol.mjs';
import { slotOrder } from './sampling.mjs';
import { controlPasses, summarizeRounds } from './summarize.mjs';

/** Validate two arm records and recompute the corresponding accepted rounds. */
export function validateCell(cell) {
  for (const role of ['base', 'candidate']) {
    const arm = cell[role];
    assert.ok(['ok', 'refused', 'incomparable', 'invalid', 'notMeasured'].includes(arm.status));
    if (arm.status !== 'ok')
      assert.equal(arm.time, null, 'Non-supported arm has timing');
    if (arm.status === 'refused') {
      assert.ok(arm.refusal && arm.code && arm.reason);
      assert.equal(arm.phase, 'load');
      assert.equal(arm.observationHash, null);
    }
  }
  const both = cell.base.status === 'ok' && cell.candidate.status === 'ok';
  if (both && cell.verdict === 'paired') {
    assert.ok(cell.base.observationHash);
    assert.equal(cell.base.observationHash, cell.candidate.observationHash);
  }
  const available = ['base', 'candidate'].filter(
    (role) => cell[role].status === 'ok',
  );
  const accepted = [];
  for (const round of cell.rounds) {
    assert.ok(Number.isInteger(round.count) && round.count > 0);
    assert.deepEqual(
      round.order,
      slotOrder(cell.order + round.round, available),
    );
    for (const [index, slot] of round.slots.entries()) {
      assert.equal(slot.role, round.order[index]);
      assert.equal(slot.count, round.count);
      assert.ok(Number.isFinite(slot.ms) && slot.ms > 0);
    }
    if (round.accepted) {
      assert.equal(
        round.slots.length,
        round.order.length,
        'Missing accepted slot',
      );
      assert.ok(round.slots.every((slot) => slot.ms >= round.minMs));
      accepted.push(round.round);
    }
  }
  if (['invalid', 'notMeasured'].includes(cell.verdict)) {
    assert.ok(cell.reason);
    assert.equal(cell.ratio, null);
    for (const role of ['base', 'candidate'])
      assert.equal(cell[role].time, null);
  } else {
    if (cell.base.status === 'incomparable') {
      assert.equal(cell.verdict, 'incomparable');
      assert.equal(cell.reason, 'base differs from the expectation');
      assert.notDeepEqual(cell.base.observed, cell.base.expected);
    } else {
      assert.equal(cell.verdict, both ? 'paired' : 'unpaired');
    }
    assert.deepEqual(
      accepted,
      available.length
        ? Array.from({ length: protocol.rounds }, (_, index) => index)
        : [],
    );
    const expected = summarizeRounds(cell.rounds);
    assert.deepEqual(cell.ratio, expected.ratio);
    for (const role of ['base', 'candidate'])
      assert.deepEqual(cell[role].time, expected[role]);
  }
}

/** Summarize support and failure counts while keeping refused cells valid. */
export function countResults(cells) {
  return {
    selected: cells.length,
    incomparable: cells.filter((cell) => cell.verdict === 'incomparable').length,
    paired: cells.filter((cell) => cell.verdict === 'paired').length,
    standalone: cells.filter(
      (cell) =>
        ['unpaired', 'incomparable'].includes(cell.verdict) &&
        [cell.base.status, cell.candidate.status].includes('ok'),
    ).length,
    refused: Object.fromEntries(
      ['base', 'candidate'].map((role) => [
        role,
        cells.reduce((counts, cell) => {
          const name = cell[role].refusal;
          if (name) counts[name] = (counts[name] ?? 0) + 1;
          return counts;
        }, {}),
      ]),
    ),
    invalid: cells.filter((cell) => cell.verdict === 'invalid').length,
    notMeasured: cells.filter((cell) => cell.verdict === 'notMeasured').length,
  };
}

/** Recompute the noise envelope from the last attempt of each control. */
export function summarizeControls(controls) {
  return {
    epsilon: Math.max(
      protocol.aa.epsilonFloor,
      ...controls.flatMap(({ attempts }) => {
        const ratio = attempts.at(-1).ratio;
        return ratio ? [Math.abs(ratio.median - 1)] : [];
      }),
    ),
    noisy: controls
      .filter(
        ({ attempts }) => !controlPasses(attempts.at(-1).ratio, protocol.aa),
      )
      .map(({ id, width }) => id + '=' + width),
  };
}

/** Validate completeness, provenance keys, raw rounds, and noise for an entire record. */
export function validateRecord(record) {
  assert.equal(record.format, protocol.format);
  assert.deepEqual(record.protocol, protocol);
  assert.ok(
    record.runId &&
      record.step &&
      Number.isFinite(record.wallMs) &&
      record.wallMs >= 0,
  );
  assert.ok(Date.parse(record.startedUtc) <= Date.parse(record.endedUtc));
  assert.match(record.arms.base.input.commit, /^[a-f0-9]{40}$/);
  assert.equal(record.arms.base.input.commit, protocol.references.base[1]);
  assert.match(record.arms.candidate.input.commit, /^[a-f0-9]{40}$/);
  const cells = selectCells(record.mode, record.requested);
  assert.equal(record.cells.length, cells.length, 'Missing or duplicated cell');
  for (const [index, cell] of record.cells.entries()) {
    for (const [name, value] of Object.entries(describeCell(cells[index])))
      assert.equal(cell[name], value, 'Incorrect cell identity: ' + name);
    validateCell(cell);
  }
  assert.deepEqual(
    record.controls.cells.map(({ id, width }) => id + '=' + width),
    protocol.core,
  );
  for (const control of record.controls.cells) {
    assert.ok(control.attempts.length > 0 && control.attempts.length <= 2);
    for (const attempt of control.attempts) validateCell(attempt);
  }
  const controls = summarizeControls(record.controls.cells);
  assert.equal(record.controls.epsilon, controls.epsilon);
  assert.deepEqual(record.controls.noisy, controls.noisy);
  const totals = countResults(record.cells);
  assert.deepEqual(record.totals, totals);
  const isValid =
    !totals.invalid && !totals.notMeasured && !controls.noisy.length;
  assert.equal(record.isValid, isValid);
  return isValid;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const record = readJson(process.argv[2]);
  if (!validateRecord(record)) process.exitCode = 1;
  console.log(
    JSON.stringify({
      isValid: record.isValid,
      totals: record.totals,
      controls: record.controls.noisy,
    }),
  );
}
