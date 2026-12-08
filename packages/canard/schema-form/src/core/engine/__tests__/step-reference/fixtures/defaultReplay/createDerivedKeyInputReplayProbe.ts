import { fileURLToPath } from 'node:url';

import type { ReplayProbe } from './types/ReplayProbe';

/**
 * Observe a real derived key's inputs also through an independent internal channel.
 * @returns A test probe which records the input array before the authored formula is called
 */
export function createDerivedKeyInputReplayProbe(): ReplayProbe {
  const observer = fileURLToPath(new URL('./defaultReplayObserver.ts', import.meta.url));
  return {
    capture: {},
    transform(code, path) {
      if (!path.endsWith('/solve/utils/derived/evaluateDerived.ts')) return code;
      const anchor = '  const { strategy } = field;';
      if (code.split(anchor).length !== 2)
        throw new Error('Missing derived key observation anchor');
      return `import { replayObserver as keyInputObserver } from ${JSON.stringify(observer)};
        ${code.replace(anchor, `  keyInputObserver.current?.internals?.push(['derived key', { capturedInputs: key.inputs }]);\n${anchor}`)}`;
    },
  };
}
