import { readRefusal } from '../judge/readRefusal.mts';
import { packageRoot } from '../paths.mjs';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isDeepStrictEqual as equal } from 'node:util';

import { machine } from './injection/model.mjs';
import { scenes } from './injectionCohort.mts';

const src = join(packageRoot, 'src/core');
const { step } = await import(src + '/engine/__tests__/step-reference/step.ts');
const { buildFieldNodeTree } = await import(src + '/surface/utils/binding/buildFieldNodeTree.ts');
const { mountFieldNode } = await import(src + '/surface/utils/binding/mountFieldNode.ts');
const { applyAction } = await import(src + '/engine/__tests__/differential-probe/engine/applyAction.ts');
const { createTestValidator } = await import(src + '/__tests__/fixtures/createTestValidator.ts');

const fields = ['value', 'layout', 'layers', 'error', 'reports'] as const;
const refused: { scene: string; feature: string }[] = [];
const results: unknown[] = [];
const disagreements: unknown[] = [];
const modelDisagreements: unknown[] = [];
let served = 0;
let operations = 0;
let callbacks = 0;
const validator = createTestValidator();

function schemaFor(field) {
  const schema: Record<string, any> = { type: field.nullable ? [field.type, 'null'] : field.type };
  if (field.default !== undefined) schema.default = field.default;
  if (field.properties) schema.properties = Object.fromEntries(Object.entries(field.properties).map(([key, child]) => [key, schemaFor(child)]));
  if (field.items) schema.items = schemaFor(field.items);
  if (field.live) schema.controls = { active: '/on === true' };
  if (field.run && !field.attach) schema.controls = { ...schema.controls, injectTo: field.run };
  return schema;
}

function watch(schema, call) {
  if (Array.isArray(schema)) return schema.map((item) => watch(item, call));
  if (!schema || typeof schema !== 'object') return schema;
  const copy = Object.fromEntries(Object.entries(schema).map(([key, value]) => [key, watch(value, call)]));
  if (typeof schema.controls?.injectTo === 'function')
    copy.controls.injectTo = (value, context) => {
      call(context.dataPath, value, context.rootValue);
      return schema.controls.injectTo(value, context);
    };
  return copy;
}

function sortedLayer(calls) {
  return calls.toSorted(([left], [right]) => left.localeCompare(right));
}

function livePaths(root) {
  const paths: string[] = [];
  const visit = (node) => {
    if (!node.isActive) return;
    paths.push(node.path);
    for (const child of node.children ?? []) visit(child);
  };
  visit(root);
  return paths.sort();
}

function readError(result) {
  if (!result.error) return null;
  return { kind: result.error.kind, members: result.error.members.map(({ path, schemaPath, origin }) => ({ path, schemaPath, ...(origin !== undefined && { origin }) })) };
}

for (const [scene, { spec, authored = schemaFor(spec), ops }] of scenes) {
  if (process.argv[3] && !scene.startsWith(process.argv[3])) continue;
  const calls: { view: unknown; entries: [string, unknown][] }[] = [];
  const warnings: any[] = [];
  const wrapped = watch(authored, (path, input, rootValue) => {
    let layer = calls.at(-1);
    if (!layer || !equal(layer.view, rootValue)) {
      layer = { view: rootValue, entries: [] };
      calls.push(layer);
    }
    layer.entries.push([path, input]);
  });
  let root;
  try {
    root = buildFieldNodeTree({
    jsonSchema: wrapped, defaultValue: structuredClone(ops[0].value), context: structuredClone(ops[0].context),
    validationMode: 0, validator, errorReporter: { hasConsumer: () => true, report: (report) => { warnings.push(report); } },
  });
  } catch (error) {
    const refusal = readRefusal(error);
    if (!refusal) throw error;
    const feature = 'contract:' + refusal;
    refused.push({ scene, feature }); continue;
  }

  served++;
  const model = machine(spec);
  let state;
  for (const [index, operation] of ops.entries()) {
    operations++;
    calls.length = warnings.length = 0;
    let thrown: unknown;
    try {
      if (index === 0) mountFieldNode(root, undefined, undefined, { deferValidation: true });
      else applyAction(root, structuredClone(operation));
    } catch (cause) { thrown = cause; }
    const layers: unknown[] = [];
    const reference = step(authored, state, structuredClone(operation), {}, index % 3, (event) => {
      if (event.kind === 'inject' && event.calls.length) layers.push(sortedLayer(event.calls.map(({ path, value }) => [path, value])));
    });
    state = reference.state;
    const expected = {
      value: reference.readings.get('').output,
      layout: [...reference.readings].filter(([, value]) => value.isLive).map(([path]) => path).sort(),
      layers, error: readError(reference),
      reports: (reference.failures ?? []).map((failure) =>
        failure.kind === 'injectTarget' ? [failure.kind, failure.details.sourcePath, failure.cause] : [failure.kind, failure.path]),
    };
    const budget = warnings.find(({ code }) => code.endsWith('.BUDGET_EXCEEDED'));
    const actual = {
      value: root.outputValue, layout: livePaths(root), layers: calls.map(({ entries }) => sortedLayer(entries)),
      error: budget ? { kind: budget.details.phase, members: budget.details.declarations } : null,
      reports: warnings.flatMap(({ code, details }) => code.endsWith('.INJECT_TARGET_MISSING')
        ? [['injectTarget', details.sourcePath, details.cause]] : code.endsWith('.EXPRESSION_THREW') ? [['inject', details.path]] : []),
    };
    callbacks += calls.reduce((count, layer) => count + layer.entries.length, 0);
    const modeled = model(structuredClone(operation));
    modeled.layers = modeled.layers.map(sortedLayer);
    const modelDiff = fields.filter((field) => !equal(modeled[field], expected[field]));
    if (modelDiff.length) modelDisagreements.push({ scene, index, fields: modelDiff });
    const diff = fields.filter((field) => !equal(actual[field], expected[field]));
    const expectedCodes = [
      ...expected.reports.map(([kind]) => kind === 'injectTarget' ? 'INJECT_TARGET_MISSING' : 'EXPRESSION_THREW'),
      ...(expected.error ? ['BUDGET_EXCEEDED'] : []),
    ];
    if (!equal(thrownCodes(thrown), expectedCodes)) diff.push('throw');
    const row = { scene, index, calls: calls.map(({ entries }) => entries.length), error: actual.error, diff, thrown: thrown instanceof Error ? thrown.message : thrown };
    results.push(row);
    if (diff.length) disagreements.push({ ...row, evidence: Object.fromEntries(diff.map((key) =>
      key === 'throw' ? [key, [thrownCodes(thrown), expectedCodes]] : [key, [actual[key], expected[key]]])) });
  }
}

const summary = { served, operations, callbacks, differing: disagreements.length, modelDiffering: modelDisagreements.length, refused };
const record = { ...summary, disagreements, modelDisagreements, results };
if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(record) + '\n');
console.log(JSON.stringify({ ...summary, first: disagreements[0]?.scene, firstDiff: disagreements[0]?.diff, firstThrow: disagreements[0]?.thrown }));
if (disagreements.length || modelDisagreements.length || !served) process.exitCode = 1;

function thrownCodes(error) {
  if (error === undefined) return [];
  const code = typeof error?.code === 'string' ? error.code.split('.').at(-1) : String(error);
  return code === 'MULTIPLE_ERRORS' ? error.details.errors.flatMap(thrownCodes) : [code];
}
