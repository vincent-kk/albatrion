// Installed by Vitest before a claims judge loads the engine, beside the full-walk probe; each
// vi.mock wraps a product module and returns its actual result unchanged, so no product file is edited.
import { vi } from 'vitest';

import { claimsProbe } from './claimsProbe';

vi.mock(
  '../../../../settle/solve/utils/graph/applyEquation/sameComputation',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/solve/utils/graph/applyEquation/sameComputation')
      >();
    const sameComputation: typeof actual.sameComputation = (previous, result) => {
      const answer = actual.sameComputation(previous, result);
      claimsProbe.comparisons?.push({ previous, result, answer });
      return answer;
    };
    return { ...actual, sameComputation };
  },
);

vi.mock(
  '../../../../settle/solve/utils/graph/applyEquation',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/solve/utils/graph/applyEquation')
      >();
    const applyEquation: typeof actual.applyEquation = (state, equation, root) => {
      const evaluation = actual.applyEquation(state, equation, root);
      if (equation.kind === 'derived')
        claimsProbe.evaluations?.push({
          slot: equation.rule.source.slot,
          declaration: equation.rule.expression.schemaPath,
          changed: evaluation.changed,
          register: state.computed.get(equation.rule.source.slot),
        });
      return evaluation;
    };
    return { ...actual, applyEquation };
  },
);

vi.mock(
  '../../../../settle/solve/utils/graph/settleLayout/registers/replayHeldComponent',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/solve/utils/graph/settleLayout/registers/replayHeldComponent')
      >();
    const replayHeldComponent: typeof actual.replayHeldComponent = (...args) => {
      const root = actual.replayHeldComponent(...args);
      claimsProbe.replays?.push({
        slots: args[1].map((register) =>
          register.member.kind === 'gate' ? register.member.rule.host : register.member.rule.source.slot,
        ),
        isReplayed: root !== undefined,
      });
      return root;
    };
    return { ...actual, replayHeldComponent };
  },
);

vi.mock(
  '../../../../settle/solve/utils/graph/settleLayout/registers/seedChangedReaders',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/solve/utils/graph/settleLayout/registers/seedChangedReaders')
      >();
    const seedChangedReaders: typeof actual.seedChangedReaders = (...args) => {
      const reached = actual.seedChangedReaders(...args);
      claimsProbe.seeds?.push(reached === undefined ? 'nothing held' : `seeds ${reached.size}`);
      return reached;
    };
    return { ...actual, seedChangedReaders };
  },
);
