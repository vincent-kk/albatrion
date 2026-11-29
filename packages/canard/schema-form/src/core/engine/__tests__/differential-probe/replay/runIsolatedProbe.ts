import { execFile } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

import { operationTimeoutMs, processTimeoutMs } from './limits';

/**
 * Replay one Vitest case in a process whose synchronous work can be terminated.
 * @param title - Name of the case to execute in the child.
 * @param verify - Whether to use the package's shadow-verification configuration.
 */
export async function runIsolatedProbe(
  title: string,
  verify: boolean,
): Promise<void> {
  const require = createRequire(import.meta.url);
  const cli = join(
    dirname(require.resolve('vitest/package.json')),
    'vitest.mjs',
  );
  const suite = fileURLToPath(new URL('../probe.test.ts', import.meta.url));
  const cwd = fileURLToPath(new URL('../../../../../../', import.meta.url));
  const directory = mkdtempSync(join(tmpdir(), 'schema-form-probe-'));
  const progress = join(directory, 'boundary');
  const controller = new AbortController();
  let timedOut: string | undefined;

  const watch = setInterval(() => {
    if (!existsSync(progress)) return;
    const contents = readFileSync(progress, 'utf8');
    const split = contents.indexOf('\n');
    if (
      split < 0 ||
      Date.now() - Number(contents.slice(0, split)) <= operationTimeoutMs
    )
      return;
    timedOut = contents.slice(split + 1);
    controller.abort();
  }, 50);

  try {
    await promisify(execFile)(
      process.execPath,
      [
        cli,
        'run',
        '--pool',
        'threads',
        '--maxWorkers',
        '1',
        '--no-color',
        '--config',
        verify ? 'vitest.verify.config.ts' : 'vite.config.ts',
        '--project',
        verify ? 'verify-unit' : 'unit',
        '--testNamePattern',
        title,
        suite,
      ],
      {
        cwd,
        env: { ...process.env, SCHEMA_FORM_PROBE_BOUNDARY_FILE: progress },
        signal: controller.signal,
        killSignal: 'SIGKILL',
        timeout: processTimeoutMs,
      },
    );
    if (!existsSync(progress))
      throw new Error('The child exited without replaying the selected case');
  } catch (error) {
    if (timedOut)
      throw new Error(
        `Probe operation exceeded ${operationTimeoutMs} ms: ${timedOut}`,
      );
    const output =
      error &&
      typeof error === 'object' &&
      'stderr' in error &&
      typeof error.stderr === 'string' &&
      error.stderr.trim()
        ? error.stderr
        : String(error);
    throw new Error(`Isolated probe failed: ${title}\n${output}`);
  } finally {
    clearInterval(watch);
    rmSync(directory, { recursive: true, force: true });
  }
}
