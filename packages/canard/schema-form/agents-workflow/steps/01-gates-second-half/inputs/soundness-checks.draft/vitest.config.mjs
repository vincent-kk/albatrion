
// Draft for step 01: checks that need no answer of the model. ENGINE is the package folder, CMP_FILE holds forms with
// answers, one per line, and CMP_OUT receives the counts. PASS=rebuild makes everything a form derives again after every
// input and compares; PASS=fail with TICK=1 stops inputs at random calls and compares what is left and what a retry gives.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const ts = require('typescript');
const engine = process.env.ENGINE;
const CALC = engine + '/src/core/engine/processes/calculate/';
const SKIP = /__tests__|\/(discardInput|dropForm|rollback|replayEntry|clearJournal|operate|captureInputEntry|readAppliedInput)\.ts/;
const plugin = {
  name: 'ticks', enforce: 'pre',
  transform(code, id) {
    const file = id.split('?')[0];
    if (!process.env.TICK || !file.startsWith(CALC) || !file.endsWith('.ts')) return;
    const isDiscard = file.endsWith('/discardInput.ts'), isClose = file.endsWith('/settleBaseline.ts');
    if (SKIP.test(file) && !isDiscard) return;
    const src = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true);
    const at = [];
    const visit = (n) => {
      if (ts.isFunctionLike(n) && n.body && ts.isBlock(n.body)) {
        const name = n.name?.text;
        if (isDiscard) { if (name === 'discardInput') at.push([n.body.getStart(src) + 1, 'globalThis.__df?.();']); }
        else if (isClose) at.push([n.body.getStart(src) + 1, 'globalThis.__cl?.();']);
        else at.push([n.body.getStart(src) + 1, 'globalThis.__tk?.();']);
      }
      ts.forEachChild(n, visit);
    };
    visit(src);
    let out = code;
    for (const [p, t] of at.sort((a, b) => b[0] - a[0])) out = out.slice(0, p) + t + out.slice(p);
    return { code: out, map: null };
  },
};
export default {
  root: engine, plugins: [plugin], cacheDir: engine + '/node_modules/.cache/soundness-checks',
  resolve: { alias: { '@/schema-form': engine + '/src', '@engine': engine + '/src' } },
  test: { globals: true, environment: 'node', dir: import.meta.dirname, include: ['**/sound.draft.ts'], testTimeout: 900000 },
};
