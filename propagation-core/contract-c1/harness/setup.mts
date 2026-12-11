// Harness setup (added by config.mts): one state per test file in globalThis.__c1; the current test's name; a
// summary line per file and up to 5 disagreement lines per (cause, schema) to the log named by C1_LOG.
import { afterAll, beforeEach, expect } from 'vitest';
import { appendFileSync } from 'node:fs';

const LOG = process.env.C1_LOG!;
const state: any = {
  file: String(expect.getState().testPath ?? ''), test: '(file level)', blueprints: new Set(), schemas: new Set(), booleanSchemas: 0, forms: new Set(),
  solves: 0, fieldsCompared: 0, undecided: 0, multiCandidate: 0, conflicts: 0, disagreements: 0, byCause: {} as Record<string, number>, written: new Map<string, number>(),
  schemaCompared: 0, schemaDiffs: 0,
  recordSchema(entry: any, blueprint: any) {
    state.schemaDiffs++;
    const schema = safeJson(blueprint?.schema);
    const count = state.written.get("schema|" + schema) ?? 0;
    state.written.set("schema|" + schema, count + 1);
    if (count < 2) appendFileSync(LOG, JSON.stringify({ kind: "schemaDiff", file: state.file, test: state.test, ...entry, schema: schema.slice(0, 800) }) + "\n");
  },
  record(entry: any, blueprint: any) {
    state.disagreements++;
    state.byCause[entry.cause] = (state.byCause[entry.cause] ?? 0) + 1;
    const schema = safeJson(blueprint?.schema);
    const key = entry.cause + '|' + schema;
    const count = state.written.get(key) ?? 0;
    state.written.set(key, count + 1);
    if (count < 5) appendFileSync(LOG, JSON.stringify({ kind: 'disagreement', file: state.file, test: state.test, ...entry, schema }) + '\n');
  },
};
(globalThis as any).__c1 = state;

function safeJson(value: unknown): string {
  try {
    const text = JSON.stringify(value, (_key, inner) => (typeof inner === 'function' ? `[function ${inner.name}]` : inner));
    return text === undefined ? String(value) : text.length > 3000 ? text.slice(0, 3000) + '…' : text;
  } catch {
    return '[unserializable]';
  }
}

beforeEach((context: any) => {
  state.file = context.task.file?.filepath ?? state.file;
  const names: string[] = [];
  for (let task = context.task; task && !task.filepath; task = task.suite) names.unshift(task.name);
  state.test = names.join(' > ');
});

afterAll(() => {
  appendFileSync(LOG, JSON.stringify({
    kind: 'file', file: state.file, schemas: state.schemas.size, booleanSchemas: state.booleanSchemas,
    blueprints: state.blueprints.size, forms: state.forms.size, solves: state.solves, fieldsCompared: state.fieldsCompared,
    undecided: state.undecided, multiCandidate: state.multiCandidate, schemaCompared: state.schemaCompared, schemaDiffs: state.schemaDiffs, conflicts: state.conflicts, disagreements: state.disagreements, byCause: state.byCause,
  }) + '\n');
});
