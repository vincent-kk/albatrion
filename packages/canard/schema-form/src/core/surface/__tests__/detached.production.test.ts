// @vitest-environment node
import { execFileSync } from 'node:child_process';
import { expect, it } from 'vitest';

// filid:contract surface-detached
it('keeps detached and handler writes inert and silent in each production runtime bundle', () => {
  const packageRoot = process.cwd();
  const script = `
    import assert from 'node:assert/strict';
    import fs from 'node:fs';
    import path from 'node:path';
    import { pathToFileURL } from 'node:url';
    const bundle = process.argv[1];
    const commonjs = bundle.endsWith('.cjs');
    const target = path.resolve('dist/.detached-production-' + process.pid + (commonjs ? '.cjs' : '.mjs'));
    try {
      const source = fs.readFileSync(bundle, 'utf8');
      fs.writeFileSync(target, source + (commonjs ? '\\nObject.assign(module.exports, { blueprint, fieldNodeFactory, mountFieldNode, PathKeyedSet });\\n' : '\\nexport { blueprint, fieldNodeFactory, mountFieldNode, PathKeyedSet };\\n'));
      const loaded = await import(pathToFileURL(target));
      const M = commonjs ? loaded.default : loaded;
      const warnings = [];
      console.warn = (...args) => warnings.push(args);
      const root = M.fieldNodeFactory(M.blueprint({
        type: 'object', properties: {
          open: { type: 'boolean' },
          leaf: { type: 'string', controls: { active: '../open' } },
          list: { type: 'array', items: { type: 'string' }, controls: { active: '../open' } },
        },
      }), { diagnostics: { status: 'stable' }, misfitPaths: new M.PathKeyedSet() });
      M.mountFieldNode(root, { open: true, leaf: 'held', list: ['a'] });
      const old = root.find('/leaf');
      const list = root.find('/list');
      root.find('/open').setValue(false);
      old.setValue('ignored');
      assert.equal(list.push('ignored'), 1);
      list.insert(0, 'ignored'); list.pop(); list.remove(0); list.update(0, 'ignored'); list.clear();
      root.find('/open').setValue(true);
      old.setValue('ignored again');
      assert.equal(root.find('/leaf').value, 'held');
      assert.deepEqual(root.find('/list').value, ['a']);
      assert.equal(warnings.length, 0);
      console.log('B11_PRODUCTION_INERT_SILENT');
      let handlerRoot;
      let calls = 0;
      let batches = 0;
      let isArmed = false;
      const attempts = [
        () => handlerRoot.find('/stable').setValue('leaked'),
        () => handlerRoot.find('/list').push('leaked'),
        () => handlerRoot.find('/list').pop(),
        () => handlerRoot.find('/list').insert(0, 'leaked'),
        () => handlerRoot.find('/list').remove(0),
        () => handlerRoot.find('/list').update(0, 'leaked'),
        () => handlerRoot.find('/list').clear(),
        () => handlerRoot.batch(() => batches++),
        () => handlerRoot.resetSubtree(),
      ];
      handlerRoot = M.fieldNodeFactory(M.blueprint({
        type: 'object', properties: {
          turn: { type: 'number', controls: { inject: (turn) => {
            if (isArmed) { calls++; attempts[turn](); }
            return {};
          } } },
          stable: { type: 'string' },
          list: { type: 'array', items: { type: 'string' } },
        },
      }), { diagnostics: { status: 'stable' }, misfitPaths: new M.PathKeyedSet() });
      M.mountFieldNode(handlerRoot, { turn: -1, stable: 'loaded', list: ['loaded'] });
      handlerRoot.setValue({ turn: -1, stable: 'held', list: ['a'] });
      isArmed = true;
      for (let turn = 0; turn < attempts.length; turn++) {
        handlerRoot.find('/turn').setValue(turn);
        assert.equal(calls, turn + 1);
        assert.deepEqual(handlerRoot.value, { turn, stable: 'held', list: ['a'] });
      }
      assert.equal(batches, 0);
      assert.equal(warnings.length, 0);
      console.log('B12_PRODUCTION_INERT_SILENT');
    } finally { fs.rmSync(target, { force: true }); }
  `;
  for (const bundle of ['index.mjs', 'index.node.mjs', 'index.cjs']) {
    const output = execFileSync(
      process.execPath,
      ['--input-type=module', '--eval', script, `dist/${bundle}`],
      {
        cwd: packageRoot,
        env: { ...process.env, NODE_ENV: 'production' },
        encoding: 'utf8',
      },
    );
    expect(output).toContain('B11_PRODUCTION_INERT_SILENT');
    expect(output).toContain('B12_PRODUCTION_INERT_SILENT');
  }
});
