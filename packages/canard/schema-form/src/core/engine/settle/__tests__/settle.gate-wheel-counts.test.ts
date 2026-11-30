import { describe, expect, it, vi } from 'vitest';

import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/types/value';

import { createTestTree } from '../../__tests__/fixtures/createTestTree';
import { engineModes } from '../../utils/cache/engineModes';
import { loadFieldNodeAtMount } from '../loadFieldNodeAtMount/loadFieldNodeAtMount';
import * as selection from '../utils/compute/childSelection/selectChildren';
import * as gates from '../utils/gates/evaluateGate';
import { gateWheelEvaluation } from '../utils/gates/gateWheelEvaluation';
import { writeFieldNode } from '../utils/write/writeFieldNode';
import { gateWheelCases } from './fixtures/gateWheelCases';
import { runGateSelectionCase } from './helpers/runGateSelectionCase';

describe('gate-form-one-key confirmation wheel counts', () => {
  it.each([100, 1000])('S1 evaluates K=%i gates in one selection', (count) => {
    const previousMode = engineModes.gateWheel;
    engineModes.setMode('gateWheel', 'skip');
    const { root } = createTestTree({
      type: 'object',
      properties: {
        sw: { type: 'number' },
        ...Object.fromEntries(
          Array.from({ length: count }, (_, index) => [
            `p${index}`,
            { type: 'number', controls: { active: '../sw >= 0' } },
          ]),
        ),
      },
    });
    loadFieldNodeAtMount(root, { sw: 1 }, WriteOption.Overwrite);
    const selecting = vi.spyOn(selection, 'selectChildren');
    const evaluating = vi.spyOn(gates, 'evaluateGate');
    try {
      writeFieldNode(
        root.__childrenByName__!.sw,
        2,
        FieldNodeWriteKind.Input,
        WriteOption.Overwrite,
      );
      expect(selecting).toHaveBeenCalledTimes(1);
      expect(evaluating).toHaveBeenCalledTimes(count);
      expect(root.runtime.diagnostics.status).toBe('stable');
    } finally {
      selecting.mockRestore();
      evaluating.mockRestore();
      engineModes.setMode('gateWheel', previousMode);
    }
  });

  it.each([5, 20, 80])(
    'S2 oneOf-%i halves write wheels and retains exact mode-specific gate counts',
    (count) => {
      const fixture = gateWheelCases.find(
        (item) => item.name === `S2 oneOf-${count}, nested=false`,
      )!;
      const previousMode = engineModes.gateWheel;
      const selecting = vi.spyOn(selection, 'selectChildren');
      const evaluating = vi.spyOn(gates, 'evaluateGate');
      const run = (mode: typeof engineModes.gateWheel) => {
        const measurements: { wheels: number; gates: number }[] = [];
        runGateSelectionCase(
          fixture,
          () => {
            engineModes.setMode('gateWheel', mode);
          },
          () => {
            measurements.push({
              wheels: selecting.mock.calls.filter(([node]) => node.path === '')
                .length,
              gates: evaluating.mock.calls.length,
            });
            selecting.mockClear();
            evaluating.mockClear();
          },
        );
        return measurements;
      };
      try {
        const baseline = run('record');
        const candidate = run('skip');
        expect(candidate[0]).toEqual(baseline[0]);
        expect(baseline.slice(1)).toEqual([
          {
            wheels: 4,
            gates: engineModes.gateSelection === 'off' ? 16 * count : 0,
          },
          {
            wheels: 2,
            gates: engineModes.gateSelection === 'off' ? 8 * count : 0,
          },
        ]);
        expect(candidate.slice(1)).toEqual([
          {
            wheels: 2,
            gates: engineModes.gateSelection === 'off' ? 8 * count : 0,
          },
          {
            wheels: 1,
            gates: engineModes.gateSelection === 'off' ? 4 * count : 0,
          },
        ]);
      } finally {
        selecting.mockRestore();
        evaluating.mockRestore();
        engineModes.setMode('gateWheel', previousMode);
      }
    },
  );

  it.each(['S4', 'S5 nested', 'S6 unrelated', 'S6 validator'])(
    '%s takes only the permitted host-wheel skip',
    (prefix) => {
      // 전수 입력·메모 없는 기준 경로의 바퀴 수를 고정한다.
      const previousPredicate = engineModes.gatePredicate;
      if (prefix === 'S6 validator')
        engineModes.setMode('gatePredicate', 'off');
      const fixture = gateWheelCases.find((item) =>
        item.name.startsWith(prefix),
      )!;
      const previousMode = engineModes.gateWheel;
      const selecting = vi.spyOn(selection, 'selectChildren');
      const measurements: { wheels: number; skipCount: number }[] = [];
      let previousSkips = gateWheelEvaluation.skipCount;
      try {
        runGateSelectionCase(
          fixture,
          () => {
            engineModes.setMode('gateWheel', 'skip');
          },
          () => {
            measurements.push({
              wheels: selecting.mock.calls.filter(([node]) => node.path === '')
                .length,
              skipCount: gateWheelEvaluation.skipCount - previousSkips,
            });
            selecting.mockClear();
            previousSkips = gateWheelEvaluation.skipCount;
          },
        );
        expect(measurements[0].skipCount).toBe(0);
        if (prefix.startsWith('S6')) {
          expect(measurements[1].skipCount).toBe(0);
          expect(measurements[1].wheels).toBe(
            prefix.includes('unrelated') ? 0 : 2,
          );
        } else expect(measurements[1].skipCount).toBeGreaterThan(0);
      } finally {
        engineModes.setMode('gatePredicate', previousPredicate);
        selecting.mockRestore();
        engineModes.setMode('gateWheel', previousMode);
      }
    },
  );

  it('an if gate with an undefined-only child can prove an identical confirmation', () => {
    const fixture = gateWheelCases.find((item) =>
      item.name.startsWith('S6 validator'),
    )!;
    const previousMode = engineModes.gateWheel;
    const beforeSkips = gateWheelEvaluation.skipCount;
    const beforeConfirmations = gateWheelEvaluation.confirmationCount;
    try {
      const emptyChild = { ...fixture, input: { kind: 'y' } };
      runGateSelectionCase(emptyChild, () => {
        engineModes.setMode('gateWheel', 'skip');
      });
      expect(gateWheelEvaluation.skipCount - beforeSkips).toBe(1);
      runGateSelectionCase(emptyChild, () => {
        engineModes.setMode('gateWheel', 'shadow');
      });
      expect(gateWheelEvaluation.confirmationCount - beforeConfirmations).toBe(
        1,
      );
      expect(gateWheelEvaluation.nonNoop).toBe(0);
    } finally {
      engineModes.setMode('gateWheel', previousMode);
    }
  });
});
