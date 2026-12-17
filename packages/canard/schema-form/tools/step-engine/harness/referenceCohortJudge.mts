import { readRefusal } from '../judge/readRefusal.mts';
import { packageRoot } from '../paths.mjs';
import { join } from 'node:path';
import { isDeepStrictEqual as equal } from 'node:util';
import { readTypedPath } from '../../../src/core/engine/processes/calculate/structures/state/utils/address/readTypedPath.ts';
import { formatReactionPath } from '../../../src/core/engine/processes/calculate/structures/state/utils/address/formatReactionPath.ts';

const src = join(packageRoot, 'src/core');
const { step } = await import(src + '/engine/__tests__/step-reference/step.ts');
const { buildFieldNodeTree } = await import(src + '/surface/utils/binding/buildFieldNodeTree.ts');
const { mountFieldNode } = await import(src + '/surface/utils/binding/mountFieldNode.ts');
const { applyAction } = await import(src + '/engine/__tests__/differential-probe/engine/applyAction.ts');
const { createTestValidator } = await import(src + '/__tests__/fixtures/createTestValidator.ts');
const validator = createTestValidator();
const summary = { scenes: 0, ops: 0, bad: 0, charges: 0, errors: 0, refused: [] as unknown[] };

/** Observe each public firing while preserving the authored return. */
function watch(schema, events) {
  if (Array.isArray(schema)) return schema.map((value) => watch(value, events));
  if (!schema || typeof schema !== 'object') return schema;
  const copy = Object.fromEntries(Object.entries(schema).map(([key, value]) => [key, watch(value, events)]));
  if (typeof schema.controls?.injectTo === 'function') {
    copy.controls.injectTo = (value, context) => {
      events.push(context.dataPath);
      return schema.controls.injectTo(value, context);
    };
  }
  return copy;
}

/** Read public values and identities by live typed address. */
function live(root) {
  const readings = new Map();
  function visit(node) {
    if (!node.isActive) return;
    readings.set(node.path, node);
    for (const child of node.children ?? []) visit(child);
  }
  visit(root);
  return readings;
}

/** Judge the same public operations as the search's independent predictions. */
export function check(id, schema, operations, predict) {
  const reports: any[] = [];
  const writes: string[] = [];
  let root;
  try {
    root = buildFieldNodeTree({
    jsonSchema: watch(schema, writes), defaultValue: structuredClone(operations[0].value),
    context: structuredClone(operations[0].context), validationMode: 0, validator,
    errorReporter: { hasConsumer: () => true, report: (report) => reports.push(report) },
  });
  } catch (error) {
    const refusal = readRefusal(error);
    if (!refusal) throw error;
    const feature = 'contract:' + refusal;
    summary.refused.push({ id, feature, operations: operations.length }); return;
  }

  summary.scenes++;
  let state;
  const stable = new Map();
  const seen = new Set();
  for (const [index, op] of operations.entries()) {
    reports.length = writes.length = 0;
    const materialized: string[][] = [];
    let actualOwners: string[] = [];
    globalThis[Symbol.for('referenceCohortFrontier')] = (paths) => {
      if (paths.length) materialized.push(paths.toSorted());
    };
    globalThis[Symbol.for('referenceCohortDefault')] = (path) => writes.push(path);
    globalThis[Symbol.for('referenceCohortRefusal')] = (members, state) => {
      actualOwners = members.map(({ request }) => formatReactionPath(readTypedPath(state, request.owner)));
    };
    let thrown;
    try {
      if (index === 0) mountFieldNode(root, undefined, undefined, { deferValidation: true });
      else applyAction(root, structuredClone(op));
    } catch (cause) { thrown = cause; }
    finally {
      delete globalThis[Symbol.for('referenceCohortFrontier')];
      delete globalThis[Symbol.for('referenceCohortDefault')];
      delete globalThis[Symbol.for('referenceCohortRefusal')];
    }
    const expected = predict(op, index);
    const layers: string[][] = [];
    const events: string[] = [];
    const reference = step(schema, state, structuredClone(op), {}, 0, (event) => {
      if (event.kind === 'materialize') layers.push([...event.paths].sort());
      if (event.kind === 'default') events.push(event.path);
      if (event.kind === 'inject') events.push(...event.calls.map(({ path }) => path));
    });
    state = reference.state;
    const nodes = live(root);
    const values = new Map([...nodes].map(([path, node]) => [path, node.value]));
    const referenceValues = new Map([...reference.readings].filter(([, reading]) => reading.isLive).map(([path, reading]) => [path, reading.value]));
    const diagnostic = reports.find(({ code }) => code.endsWith('.BUDGET_EXCEEDED'));
    const error = diagnostic ? { kind: diagnostic.details.phase, members: diagnostic.details.declarations } : null;
    const referenceError = reference.error ? { kind: reference.error.kind, members: reference.error.members.map(({ path, schemaPath, origin }) => ({ path, schemaPath, ...(origin !== undefined && { origin }) })) } : null;
    const referenceOwners = new Map([...reference.readings].map(([path, reading]) => [reading.instance, path]));
    const expectedOwners = reference.error?.members.map(({ instance }) => referenceOwners.get(instance) ?? expected.transient?.get(instance)) ?? [];
    const diff: string[] = [];
    if (!equal(values, referenceValues) || !equal(values, expected.values)) diff.push('live values');
    if (!equal(root.outputValue, reference.readings.get('').output)) diff.push('output');
    if (!equal(error, referenceError)) diff.push('budget');
    if (!equal(actualOwners, expectedOwners)) diff.push('budget owner');
    if (!equal(writes, events)) diff.push('firing');
    if (!equal(materialized, layers) || !equal(materialized, expected.layers)) diff.push('materialization');
    if (Boolean(thrown) !== Boolean(referenceError)) diff.push('throw');
    for (const [path, token] of expected.ids ?? []) {
      const node = nodes.get(path);
      if (!node || (stable.has(token) ? stable.get(token) !== node : seen.has(node))) diff.push('lifetime');
      stable.set(token, node);
      seen.add(node);
    }
    summary.ops++;
    summary.charges += writes.length + materialized.flat().length;
    if (error) summary.errors++;
    if (diff.length) summary.bad++;
    console.log(JSON.stringify({ id, index, live: nodes.size, diff, error, referenceError, thrown: thrown?.message }));
  }
}

export const totals = () => summary;
