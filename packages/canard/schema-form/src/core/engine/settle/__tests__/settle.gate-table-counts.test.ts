import { describe, expect, it, vi } from 'vitest';

import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/types/value';

import { createTestTree } from '../../__tests__/fixtures/createTestTree';
import { engineModes } from '../../utils/cache/engineModes';
import { loadFieldNodeAtMount } from '../loadFieldNodeAtMount/loadFieldNodeAtMount';
import * as steps from '../utils/compute/childSelection/selectEntryStep';
import * as roots from '../utils/compute/selectNodeSchema';
import * as evaluating from '../utils/gates/evaluateGate';
import { writeFieldNode } from '../utils/write/writeFieldNode';
import { gateTableCases } from './fixtures/gate-table/gateTableCases';

// filid:contract settle-gate-table-selection
describe('untimed attribution at the fixed-width first switch', () => {
  it('N=80 has exact old and new child, root and step counts', () => {
    const selectionMode = engineModes.gateSelection;
    const wheelMode = engineModes.gateWheel;
    const observations: unknown[] = [];
    try {
      engineModes.setMode('gateWheel', 'skip');
      for (const mode of ['off', 'table'] as const) {
        engineModes.setMode('gateSelection', mode);
        const { root } = createTestTree(gateTableCases[1].schema);
        loadFieldNodeAtMount(root, { kind: 'kind_0' }, WriteOption.Overwrite);
        let rootPhase = false;
        let rootEvaluations = 0;
        let childEvaluations = 0;
        let stepVisits = 0;
        const selectRoot = roots.selectNodeSchema;
        const evaluate = evaluating.evaluateGate;
        const select = steps.selectEntryStep;
        const rootSpy = vi
          .spyOn(roots, 'selectNodeSchema')
          .mockImplementation((...args) => {
            rootPhase = true;
            try {
              return selectRoot(...args);
            } finally {
              rootPhase = false;
            }
          });
        const evaluateSpy = vi
          .spyOn(evaluating, 'evaluateGate')
          .mockImplementation((...args) => {
            if (rootPhase) rootEvaluations++;
            else childEvaluations++;
            return evaluate(...args);
          });
        const stepSpy = vi
          .spyOn(steps, 'selectEntryStep')
          .mockImplementation((...args) => {
            stepVisits++;
            return select(...args);
          });
        try {
          writeFieldNode(
            root.__childrenByName__!.kind,
            'kind_79',
            FieldNodeWriteKind.Input,
            WriteOption.Overwrite,
          );
        } finally {
          rootSpy.mockRestore();
          evaluateSpy.mockRestore();
          stepSpy.mockRestore();
        }
        const counts = { mode, rootEvaluations, childEvaluations, stepVisits };
        expect(counts).toEqual(
          mode === 'off'
            ? {
                mode,
                rootEvaluations: 160,
                childEvaluations: 480,
                stepVisits: expect.any(Number),
              }
            : {
                mode,
                rootEvaluations: 0,
                childEvaluations: 0,
                stepVisits: expect.any(Number),
              },
        );
        expect(stepVisits).toBeLessThanOrEqual(mode === 'off' ? 480 : 12);
        observations.push(counts);
      }
      console.log('GATE_TABLE_COUNTS', JSON.stringify(observations));
    } finally {
      engineModes.setMode('gateSelection', selectionMode);
      engineModes.setMode('gateWheel', wheelMode);
    }
  });
});
