import assert from 'node:assert/strict';
import { loadavg } from 'node:os';

import { startArm } from './arm.mjs';
import { reviewedBaseDifference } from './baseDifferences.mjs';
import { describeCell } from './catalog.mjs';
import { protocol } from './protocol.mjs';
import { summarize, summarizeRounds } from './summarize.mjs';

/** Reject clocks and failed operations before using a slot. */
function validSample(result, count) {
  assert.equal(result.status, 'ok', result.reason);
  assert.equal(result.count, count);
  assert.ok(result.ms > 0 && Number.isFinite(result.ms), 'Invalid slot clock');
  return result;
}

/** Derive a shared iteration count from the faster pilot median. */
export function nextSlotCount(count, shortestMs, minMs) {
  assert.ok(Number.isFinite(shortestMs) && shortestMs > 0);
  return Math.max(count + 1, Math.ceil((1.1 * count * minMs) / shortestMs));
}

/** Schedule ABBA and BAAB on alternating rounds, or two slots on the supported arm. */
export function slotOrder(parity, roles) {
  if (roles.length === 1) return [roles[0], roles[0]];
  return parity % 2 === 0
    ? ['base', 'candidate', 'candidate', 'base']
    : ['candidate', 'base', 'base', 'candidate'];
}

/** Probe two implementations and collect raw paired rounds in two isolated workers. */
export async function measureCell(
  cell,
  inputs,
  { deadline = Infinity, probesOnly = false, onProbe } = {},
) {
  const description = describeCell(cell);
  const startedMs = performance.now();
  const loadBefore = loadavg();
  const roles = ['base', 'candidate'];
  const arms = {};
  const probes = {};
  const pilots = {};
  const warmups = {};
  const slots = [];
  let reason = null;
  let isIncomparable = false;
  try {
    // Load, probe, and warm each arm serially. An idle worker only waits for IPC.
    for (const role of roles) {
      arms[role] = await startArm(inputs[role]);
      probes[role] = await arms[role].receive({ cell, kind: 'probe' });
      if (role === 'base' &&
          arms[role].identity.commit === protocol.references.base[1] &&
          reviewedBaseDifference(cell.id, probes[role])) {
        probes[role].status = 'incomparable';
        isIncomparable = true;
      }
      onProbe?.(role, probes[role]);
    }
    if (
      probes.base.status === 'invalid' ||
      probes.candidate.status === 'invalid'
    )
      throw new Error('Independent correctness check failed');
    const available = roles.filter((role) => probes[role].status === 'ok');
    if (available.length === 2)
      assert.equal(
        probes.base.observationHash,
        probes.candidate.observationHash,
        'Arm observations differ',
      );
    if (!probesOnly && available.length) {
      for (const role of available)
        pilots[role] = validSample(
          await arms[role].receive({
            cell,
            kind: 'pilot',
            count: protocol.pilotSamples,
          }),
          protocol.pilotSamples,
        );
      const slow =
        summarize((pilots.candidate ?? pilots.base).samples).median > 300;
      const minMs = slow ? 1 : protocol.minMs;
      let count = Math.max(
        1,
        Math.ceil(
          minMs /
            Math.min(
              ...available.map(
                (role) => summarize(pilots[role].samples).median,
              ),
            ),
        ),
      );
      const warmupCount = slow ? 0 : protocol.warmups - protocol.pilotSamples;
      if (warmupCount > 0)
        for (const role of available)
          warmups[role] = validSample(
            await arms[role].receive({
              cell,
              kind: 'warmup',
              count: warmupCount,
            }),
            warmupCount,
          );
      for (let round = -1; round < protocol.rounds; round++) {
        const order = slotOrder(description.order + round, available);
        for (let attempt = 0; attempt <= protocol.maxRetries; attempt++) {
          const row = {
            round,
            attempt,
            count,
            order,
            minMs,
            slots: [],
            accepted: false,
          };
          slots.push(row);
          for (const role of order) {
            if (performance.now() >= deadline)
              throw new Error('Mode wall-time budget exhausted');
            const result = validSample(
              await arms[role].receive({ cell, kind: 'slot', count }),
              count,
            );
            row.slots.push({ role, count, ms: result.ms, calls: result.calls });
          }
          const shortest = Math.min(...row.slots.map((slot) => slot.ms));
          if (round < 0) break;
          if (shortest >= minMs) {
            row.accepted = true;
            break;
          }
          if (attempt === protocol.maxRetries)
            throw new Error('Minimum slot time did not stabilize');
          count = nextSlotCount(count, shortest, minMs);
        }
      }
    }
  } catch (error) {
    reason = error.message;
  } finally {
    for (const arm of Object.values(arms)) await arm.close();
  }

  const summaries = summarizeRounds(slots);
  const result = {
    ...description,
    reason: reason ?? (isIncomparable ? 'base differs from the expectation' : null),
    loadBefore,
    loadAfter: loadavg(),
    wallMs: performance.now() - startedMs,
    pilots,
    warmups,
    rounds: slots,
    ratio: reason ? null : summaries.ratio,
    verdict: reason ? 'invalid' : isIncomparable ? 'incomparable' : summaries.ratio ? 'paired' : 'unpaired',
  };
  for (const role of roles) {
    const probe = probes[role] ?? { status: 'invalid', reason };
    result[role] = {
      status: probe.status,
      phase: probe.phase ?? null,
      code: probe.code ?? null,
      refusal: probe.refusal ?? null,
      reason: probe.reason ?? null,
      observed: probe.observed ?? null,
      expected: probe.expected ?? null,
      observationHash: probe.observationHash ?? null,
      fields: probe.fields ?? null,
      liveNodes: probe.liveNodes ?? null,
      time: reason ? null : summaries[role],
      instructions: null,
      memory: null,
      identity: arms[role]?.identity ?? null,
    };
  }
  return result;
}
