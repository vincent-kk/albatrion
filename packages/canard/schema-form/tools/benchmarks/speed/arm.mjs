import assert from 'node:assert/strict';
import { fork } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';

import { protocol } from './protocol.mjs';
import { readArtifact } from './verifyArtifact.mjs';

/** Start an isolated worker, verifying its runtime and exact loaded arm before any request. */
export async function startArm({ manifest, synthetic }) {
  const artifact = readArtifact(manifest);
  const worker = fork(
    fileURLToPath(new URL('./worker.mjs', import.meta.url)),
    [manifest, ...(synthetic ? [JSON.stringify(synthetic)] : [])],
    {
      execArgv: protocol.flags,
      env: {
        PATH: process.env.PATH,
        NODE_ENV: 'production',
        TZ: 'UTC',
        LANG: 'C',
        LC_ALL: 'C',
      },
      stdio: ['ignore', 'ignore', 'inherit', 'ipc'],
    },
  );
  function receive(send) {
    return new Promise((resolve, reject) => {
      const clean = () => {
        clearTimeout(timeout);
        worker.off('message', answer);
        worker.off('exit', exit);
        worker.off('error', fail);
      };
      const answer = (message) => {
        clean();
        resolve(message);
      };
      const fail = (error) => {
        clean();
        reject(error);
      };
      const exit = (code, signal) =>
        fail(new Error('Arm exited: ' + (signal ?? code)));
      const timeout = setTimeout(() => {
        fail(new Error('Arm timed out'));
        worker.kill();
      }, 120_000);
      worker.once('message', answer);
      worker.once('error', fail);
      worker.once('exit', exit);
      if (send)
        worker.send(send, (error) => {
          if (error) fail(error);
        });
    });
  }
  async function close() {
    if (worker.exitCode === null && worker.signalCode === null) {
      const ended = once(worker, 'exit');
      worker.kill();
      await ended;
    }
  }
  try {
    const identity = await receive();
    assert.equal(identity.pid, worker.pid);
    assert.equal(identity.executable, process.execPath);
    assert.deepEqual(identity.flags, protocol.flags);
    assert.equal(identity.productHash, artifact.productHash);
    assert.equal(identity.copyHash, synthetic?.hash ?? artifact.copyHash);
    if (!synthetic) assert.equal(identity.loaded, artifact.copy);
    assert.equal(identity.dependencies[identity.loaded], identity.copyHash);
    return { identity: { ...identity, commit: artifact.input.commit }, receive, close };
  } catch (error) {
    await close();
    throw error;
  }
}
