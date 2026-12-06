import type { ReplayProbe } from '../types/ReplayProbe';
import { coverageCapture } from './coverageCapture';
import { instrumentCoverageReplay } from './instrumentCoverageReplay';

const solve = 'core/engine/settle/solve/utils/';
const registerRows = solve + 'projection/candidate/rows/CheckpointRows.ts';
const solving = solve + 'graph/settleEquations.ts';
const repairing = solve + 'projection/repairProjection.ts';
const collection = solve + 'view/collectSolvedView.ts';

/**
 * Observe the frozen change history and the actual borrow coordinates on separate mounts.
 * @param frozen - Whether the checked bundle owns the reference traversal
 * @returns Exact fail-closed replay instrumentation.
 */
export function createCoverageProbe(frozen: boolean): ReplayProbe {
  return {
    capture: coverageCapture,
    transform(code, path) {
      if (frozen && path === registerRows) {
        const record = 'const working = this.__rows__.read(address);';
        if (code.split(record).length !== 2)
          throw new Error('Missing replaced row anchor');
        const changes = `
          if (previousRow?.bindings && declarations.some((declaration, index) => {
            const binding = readDeclarationBinding(declaration);
            return !('authored' in binding) && binding !== previousRow.bindings?.[index];
          })) replayProbe.syntheticBinding(field.source.path);`;
        code = code.replace(record, record + changes);

        const anchor = 'const previous = readDecisionCell(row.decisions, key);';
        if (code.split(anchor).length !== 2)
          throw new Error('Missing frozen gate journal anchor');
        return code.replace(
          anchor,
          anchor +
            '\nif (previous?.value !== cell?.value) replayProbe.gateChange(key, previous?.value, cell?.value);',
        );
      }
      if (frozen && (path === solving || path === repairing)) {
        const anchor =
          path === solving
            ? 'const expressions = readExpressionIndex(input.blueprint);'
            : 'const recipes = ensureProjectionRecipes(state.computed);';
        if (code.split(anchor).length !== 2)
          throw new Error('Missing frozen source change anchor');
        return code.replace(
          anchor,
          (path === solving
            ? 'replayProbe.openSolve();'
            : 'replayProbe.repair(change.targets, change.decision, change.decision === undefined ? undefined : state.decisions.get(change.decision));') +
            '\n' +
            anchor,
        );
      }
      if (path === collection) return instrumentCoverageReplay(code, frozen);
      return code;
    },
  };
}
