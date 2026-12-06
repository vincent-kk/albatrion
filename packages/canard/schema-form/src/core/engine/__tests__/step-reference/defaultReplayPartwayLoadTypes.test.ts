import { expect, it } from 'vitest';

import { buildDefaultReplay } from './fixtures/defaultReplay/buildDefaultReplay';
import { compareDefaultReplay } from './fixtures/defaultReplay/compareDefaultReplay';
import type { ReplayScene } from './fixtures/defaultReplay/types';

/** A terminal box opens after mount, ahead of records whose intervals stay borrowable. */
const scene: ReplayScene = {
  schema: {
    type: 'object',
    properties: {
      closed: { type: 'boolean' },
      box: { type: 'object', properties: { child: { type: 'number', default: 1 } } },
      rows: {
        type: 'array',
        items: { type: 'object', properties: { a: { type: 'number' }, b: { type: 'string', default: 'x' } } },
      },
      tail: { type: 'number' },
    },
    allOf: [{
      controls: { active: './closed === true' },
      properties: { box: { options: { terminal: true } } },
    }],
  },
  value: { closed: true, box: {}, rows: Array.from({ length: 16 }, (_, a) => ({ a })), tail: 1 },
  operations: [
    { kind: 'write', path: '/closed', value: false },
    { kind: 'write', path: '/tail', value: 2 },
    { kind: 'write', path: '/closed', value: true },
    { kind: 'write', path: '/rows/3/a', value: 30 },
  ],
};

const typeAnchor = '    instancesBySlot,\n    loadTypes,\n    loadStrategies,\n';

it('forwards borrowed load types after an opening starts them partway', async () => {
  const read = async (variant: 'current' | 'frozen') => {
    const types: unknown[] = [];
    let partway = 0;
    let forwarded = 0;
    let borrowedStarts: number[] = [];
    const replay = await buildDefaultReplay(variant, {
      capture: {
        types(loadTypes?: ReadonlyMap<string, unknown>, loadStrategies?: ReadonlyMap<string, unknown>) {
          types.push([loadTypes && [...loadTypes], loadStrategies && [...loadStrategies]]);
        },
        borrowed(start: number) { borrowedStarts.push(start); },
        solved(loadStart: number | undefined) {
          if (loadStart !== undefined && loadStart > 0) partway++;
          if (loadStart !== undefined) forwarded += borrowedStarts.filter((start) => start >= loadStart).length;
          borrowedStarts = [];
        },
      },
      transform(code, path) {
        if (!path.endsWith('/solve/utils/view/collectSolvedView.ts')) return code;
        if (code.split(typeAnchor).length !== 2) throw new Error('Missing load type probe');
        const probed = code.replace(typeAnchor,
          '    instancesBySlot,\n    (replayProbe.types(loadTypes, loadStrategies), loadTypes),\n    loadStrategies,\n');
        if (variant === 'frozen') return probed;
        // Partway: a Solve whose load start (rule P4) is above 0. Forwarded: a borrowed segment at or after it.
        const start = '    : forwardedOpening === undefined ? firstOpening : Math.min(firstOpening, forwardedOpening);\n';
        const forward = '            const startPreorder = ordinal;\n';
        if (probed.split(start).length !== 2 || probed.split(forward).length !== 2)
          throw new Error('Missing partway load type probes');
        return probed
          .replace(start, `${start}  replayProbe.solved(loadStart);\n`)
          .replace(forward, `${forward}            replayProbe.borrowed(startPreorder);\n`);
      },
    });
    return { trace: replay(scene), types, partway, forwarded };
  };
  const reference = await read('frozen');
  const current = await read('current');
  compareDefaultReplay(current.trace, reference.trace, 'partway load types');
  expect(current.types).toEqual(reference.types);
  expect(current.partway).toBeGreaterThan(0);
  expect(current.forwarded).toBeGreaterThan(0);
}, 120_000);
