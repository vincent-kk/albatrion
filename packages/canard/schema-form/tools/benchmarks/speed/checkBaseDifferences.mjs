// CLI entry: reproduce the three reviewed discrepancies at the unwrapped binding.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { readJson } from './io.mjs';
import { cache } from './paths.mjs';
import { readInjectKey } from './readInjectKey.mjs';
import { readArtifact } from './verifyArtifact.mjs';

const inputs = readJson(process.argv[2] ?? join(cache, 'arms.json'));
const number = { type: 'number' };
const boolean = { type: 'boolean' };
const string = { type: 'string' };

for (const role of ['base', 'candidate']) {
  const { manifest } = inputs[role];
  const artifact = readArtifact(manifest);
  const bundle = join(dirname(manifest), 'tree', artifact.copy);
  const binding = await import(pathToFileURL(bundle).href);
  const injectKey = readInjectKey(readFileSync(bundle, 'utf8'));
  /** Mount one minimal authored object without the speed adapter or witness code. */
  function mount(properties, defaultValue, clauses) {
    const root = binding.buildFieldNodeTree({
      jsonSchema: { type: 'object', properties, ...clauses },
      defaultValue,
      validationMode: binding.ValidationMode.None,
    });
    binding.mountFieldNode(root);
    return root;
  }
  for (const explicit of [false, true]) {
    const root = mount({
      source: number,
      changed: number,
      v0: { ...number, controls: { derived: '../source + 1' } },
    }, { source: 1, changed: 1, v0: 1 });
    const writes = [0, 1, 2].map((changed) => {
      const value = { source: 1, changed, v0: 1 };
      if (explicit) root.setValue(value, binding.SetValueOption.Overwrite);
      else root.setValue(value);
      return root.outputValue;
    });
    console.log(JSON.stringify({ role, id: 'object-write', explicit, writes }));
  }
  const cases = [
    ['inject-gated', { approved: boolean, productCode: string, receipt: string },
      { approved: false, productCode: 'SKU', receipt: '' },
      { controls: { active: './approved' }, properties: {
        productCode: { ...string, controls: { [injectKey]: (value) => ({ '../receipt': value }) } },
      } }, '/approved'],
    ['strategy-switch', { oneInput: boolean, details: { type: 'object', properties: { quantity: number } } },
      { oneInput: false, details: { quantity: 2 } },
      { controls: { active: './oneInput' }, properties: { details: { options: { terminal: true } } } },
      '/oneInput'],
  ];
  for (const [id, properties, input, clause, path] of cases) {
    let phase = 'load';
    try {
      const root = mount(properties, input, {allOf: [clause]});
      phase = 'operation';
      root.find(path).setValue(true);
      console.log(JSON.stringify({ role, id, value: root.outputValue, strategy: root.find('/details')?.strategy }));
    } catch (error) {
      console.log(JSON.stringify({ role, id, phase, code: error.code, refusal: error.details?.refusal, error: error.message }));
    }
  }
}
