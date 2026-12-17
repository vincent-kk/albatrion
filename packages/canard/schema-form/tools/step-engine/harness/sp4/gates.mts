import { fileURLToPath as localPath } from 'node:url';
// Gate and selection fixture from cost4/gates.mts, with the scale table's leaf-write as the reference.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { Session } from 'node:inspector/promises';
import { createRequire } from 'node:module';

import { nativeSourceArm } from '../nativeSourceArm.mts';
import { readWalkStacks, startWalks, stopWalks } from './recordWalks.mjs';

const core = localPath(new URL('../../../../src/core', import.meta.url));
const { buildFieldNodeTree } = await import(core + '/surface/utils/binding/buildFieldNodeTree.ts');
const { mountFieldNode } = await import(core + '/surface/utils/binding/mountFieldNode.ts');
const benchmark = core + '/engine/__tests__/scale-table/fixtures/scenarios';
const { prepareScenario } = await import(benchmark + '/prepareScenario.ts');
const { scenarios } = await import(benchmark + '/scenarios.ts');
const require = createRequire(import.meta.url);
const instructions = require('../../out/native/count.node');
const [mode, outputFile, filter] = process.argv.slice(2);
assert.ok(outputFile && ['walks', 'counts', 'instructions'].includes(mode));
const output = {};

function makeGate(kind, width) {
  const governed = 4;
  const properties = {}, defaults = {};
  let schema;
  if (kind === 'gate') {
    properties.open = { type: 'boolean' }; defaults.open = true;
    const members = {};
    for (let i = 0; i < governed; i++) members['x' + i] = { type: 'string', default: 'a' };
    properties.group = { type: 'object', controls: { active: '/open' }, properties: members };
    defaults.group = Object.fromEntries(Array.from({ length: governed }, (_, i) => ['x' + i, 'a']));
    for (let i = governed + 2; i < width; i++) { properties['p' + i] = { type: 'number' }; defaults['p' + i] = i; }
    schema = { type: 'object', properties };
  } else {
    properties.mode = { type: 'string' }; defaults.mode = 's';
    const s = {}, n = {};
    for (let i = 0; i < governed; i++) { s['x' + i] = { type: 'string' }; n['x' + i] = { type: 'number' }; defaults['x' + i] = 'a'; }
    for (let i = governed + 1; i < width; i++) { properties['p' + i] = { type: 'number' }; defaults['p' + i] = i; }
    schema = { type: 'object', properties, oneOf: [
      { controls: { active: './mode === "s"' }, properties: s },
      { controls: { active: './mode === "n"' }, properties: n },
    ] };
  }
  const root = buildFieldNodeTree({ jsonSchema: schema, defaultValue: defaults, validationMode: 0 });
  mountFieldNode(root, undefined, undefined, { deferValidation: true });
  const switcher = root.find(kind === 'gate' ? '/open' : '/mode');
  assert.ok(switcher);
  const memberPath = kind === 'gate' ? '/group/x0' : '/x0';
  const original = root.find(memberPath);
  assert.ok(original);
  if (kind === 'gate') {
    switcher.setValue(false);
    assert.ok(!root.find(memberPath)?.isActive);
    switcher.setValue(true);
    assert.ok(root.find(memberPath)?.isActive);
  }
  return {
    prepare: () => kind === 'gate'
      ? () => { switcher.setValue(false); switcher.setValue(true); }
      : () => switcher.setValue('n'),
    restore: () => { if (kind === 'oneOf') switcher.setValue('s'); },
    verify: () => {
      if (kind === 'oneOf') {
        assert.notEqual(root.find(memberPath), original);
        assert.equal(root.find(memberPath)?.type, 'number');
      } else assert.ok(root.find(memberPath)?.isActive);
    },
  };
}

const leaf = nativeSourceArm('core').engine;
for (const kind of ['gate', 'oneOf', 'leaf-write']) for (const width of [64, 256, 1024]) {
  const cell = `${kind}=${width}`;
  if (filter && filter !== cell) continue;
  const workload = kind === 'leaf-write' ? scenarios['leaf-write'](width) : undefined;
  const { prepare, restore, verify } = workload
    ? { prepare: () => prepareScenario(workload, leaf), restore: () => {}, verify: () => {} }
    : makeGate(kind, width);
  if (mode === 'counts' || mode === 'walks') {
    if (mode === 'counts') {
      prepare()();
      restore();
    }
    const session = new Session();
    session.connect();
    await session.post('Debugger.enable');
    await session.post('Profiler.enable');
    await session.post('Profiler.startPreciseCoverage', { callCount: true, detailed: false });
    const operation = prepare();
    await session.post('Profiler.takePreciseCoverage');
    startWalks();
    operation();
    const walks = stopWalks();
    const { result } = await session.post('Profiler.takePreciseCoverage');
    verify();
    const calls = {};
    for (const script of result) {
      if (!(script.url.includes('/core-m1/') || script.url.includes('/settle/') || script.url.includes('/calculate/') ||
            script.url.includes('/packages/canard/schema-form/src/core/') || script.url === '')) continue;
      const formula = script.url === '' ? (await session.post('Debugger.getScriptSource', { scriptId: script.scriptId })).scriptSource : undefined;
      for (const fn of script.functions) {
        const { count, startOffset } = fn.ranges[0];
        if (!count) continue;
        const key = `${fn.functionName || '(anonymous)'}@${formula ?? script.url}:${startOffset}`;
        calls[key] = (calls[key] ?? 0) + count;
      }
    }
    session.disconnect();
    output[cell] = { calls, walks, stacks: readWalkStacks() };
  } else {
    for (let i = 0; i < 80; i++) { prepare()(); restore(); }
    const samples = [];
    for (let round = 0; round < 5; round++) {
      let sum = 0;
      for (let i = 0; i < 28; i++) {
        const operation = prepare();
        global.gc();
        const start = instructions();
        operation();
        sum += instructions() - start;
        restore();
      }
      samples.push(sum / 28);
    }
    prepare()();
    verify();
    output[cell] = samples;
  }
}
assert.ok(Object.keys(output).length);
writeFileSync(outputFile, JSON.stringify(output, null, 2));
