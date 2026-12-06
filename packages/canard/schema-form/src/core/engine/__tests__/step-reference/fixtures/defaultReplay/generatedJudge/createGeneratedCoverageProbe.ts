import type { ReplayProbe } from '../types/ReplayProbe';
import { coverageCapture } from '../intervalCoverage/coverageCapture';
import { createCoverageProbe } from '../intervalCoverage/createCoverageProbe';

const view = 'core/engine/settle/solve/utils/view/';

/**
 * Count interval geometry and lazy reading reconstruction, then exhaust all
 * reading, load-type and terminal-source iterators while that Solve is current.
 * @param readings - Counters for actual reconstruction and native observations
 * @returns A current-bundle probe that leaves replay values intact
 */
export function createGeneratedCoverageProbe(readings: { rebuilt: number; native: number; underLoad: number }): ReplayProbe {
  const coverage = createCoverageProbe(false);
  return {
    capture: {
      ...coverageCapture,
      rebuilt() { readings.rebuilt++; },
      nativeInput() { readings.native++; },
      underLoad(loadStart: number | undefined) {
        if (loadStart === undefined) return;
        for (const [, , , , , end] of coverageCapture.result().at(-1)?.spans ?? [])
          if (end > loadStart) readings.underLoad++;
      },
    },
    transform(code, path) {
      code = coverage.transform(code, path);
      const anchor = path === view + 'collectSolvedView.ts'
        ? '  viewContributions.set(fields, {'
        : path === view + 'utils/readBorrowedPublishedField.ts'
          ? '  const reading = assembleBorrowedReading({'
          : undefined;
      if (!anchor) return code;
      if (code.split(anchor).length !== 2) throw new Error('Missing generated coverage anchor: ' + path);
      const observation = path === view + 'collectSolvedView.ts'
        ? 'for (const reading of fields.values()) void reading;\n' +
          'for (const type of loadTypes?.values() ?? []) void type;\n' +
          'for (const source of terminalSources.values()) void source;\n' +
          'replayProbe.underLoad(loadStart);'
        : 'replayProbe.rebuilt();';
      code = code.replace(anchor, observation + '\n' + anchor);
      if (path !== view + 'utils/readBorrowedPublishedField.ts') return code;
      const inputs = '  const reusesTypes = sameIdentityContainer(row.nativeTypes, prior.types);';
      if (code.split(inputs).length !== 2) throw new Error('Missing borrowed native input anchor');
      return code.replace(inputs,
        'if (row.nativeTypes !== prior.types || row.nativeRank !== prior.rank) replayProbe.nativeInput();\n' + inputs);
    },
  };
}
