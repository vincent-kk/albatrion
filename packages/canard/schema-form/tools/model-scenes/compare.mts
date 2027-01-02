// From the package directory: node --import tsx tools/model-scenes/compare.mts <answers> [--report <file>] [--shrink <count>]
import { writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

import { judgeModelAnswer } from '../../src/core/engine/__tests__/fixtures/judgeModelAnswer.ts';
import { readModelAnswers } from '../../src/core/engine/__tests__/fixtures/modelAnswers.ts';
import { ModelWorker } from './model-worker.mjs';
import { shrink } from './shrink.mts';

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: { report: { type: 'string' }, shrink: { type: 'string', default: '0' } },
});
const limit = Number(values.shrink);
if (positionals.length !== 1 || !Number.isSafeInteger(limit) || !/^\d+$/.test(values.shrink))
  throw new Error('usage: compare.mts <answers file> [--report <file>] [--shrink <count>]');

const matches = [];
const differences = [];
const refused: Record<string, (string | number)[]> = {};
const worker = new ModelWorker();
let isBuilt = false;
try {
  for (const answer of readModelAnswers(positionals[0])) {
    const verdict = judgeModelAnswer(answer);
    if (verdict.kind === 'same') matches.push(answer.name);
    else if (verdict.kind === 'refused') (refused[verdict.refusal] ??= []).push(answer.name);
    else {
      const input = verdict.index === 0 ? { initial: answer.initial, context: answer.context } : answer.steps[verdict.index - 1];
      const { reads, ...form } = answer;
      const difference = { name: answer.name, form, input, ...verdict };
      if (differences.length < limit) {
        try {
          if (!isBuilt) {
            ModelWorker.build();
            isBuilt = true;
          }
          const reduced = await shrink(worker, answer, verdict);
          differences.push({ ...difference, reduced });
        } catch (cause) {
          const shrinkError = cause instanceof Error ? cause.message : String(cause);
          differences.push({ ...difference, shrinkError });
        }
      } else differences.push(difference);
    }
  }
} finally {
  worker.stop();
}

const served = matches.length + differences.length;
const counts = Object.fromEntries(Object.entries(refused).map(([reason, names]) => [reason, names.length]));
const summary = {
  matched: matches.length,
  different: differences.length,
  refused: counts,
  served,
  differencesPer200Served: served ? (200 * differences.length) / served : null,
};
console.log(JSON.stringify(summary, null, 2));
if (values.report)
  writeFileSync(values.report, JSON.stringify({ summary, matches, refused, differences }, null, 2) + '\n');
