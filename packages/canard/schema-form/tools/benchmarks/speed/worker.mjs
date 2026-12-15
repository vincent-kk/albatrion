// Fork entry: open exactly one arm, then process one request at a time.
import { openBinding } from './binding.mjs';
import { sample } from './sample.mjs';

const manifest = process.argv[2];
const synthetic = process.argv[3] ? JSON.parse(process.argv[3]) : undefined;
const binding = await openBinding(manifest, synthetic);
const { copyHash, productHash, loaded, dependencies } = binding;
process.send({
  pid: process.pid,
  executable: process.execPath,
  flags: process.execArgv,
  copyHash,
  productHash,
  loaded,
  dependencies,
});
process.on('message', async ({ cell, kind, count }) => {
  if (kind === 'probe' || kind === 'counterexample') {
    process.send(
      await sample(binding, cell, {
        verify: true,
        counterexample: kind === 'counterexample',
      }),
    );
    return;
  }
  let ms = 0;
  let calls = 0;
  const samples = [];
  for (let index = 0; index < count; index++) {
    const result = await sample(binding, cell, { timed: true });
    if (result.status !== 'ok') {
      process.send(result);
      return;
    }
    ms += result.ms;
    calls += result.calls;
    if (kind === 'pilot' || kind === 'warmup') samples.push(result.ms);
  }
  process.send({ status: 'ok', count, ms, calls, samples });
});
