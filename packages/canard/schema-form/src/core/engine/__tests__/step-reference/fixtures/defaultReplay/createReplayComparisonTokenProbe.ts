import { fileURLToPath } from 'node:url';

import type { ReplayProbe } from './types/ReplayProbe';

/**
 * Relay an input through real delivery and pass the private token to a test handler.
 * @param handler - Observes the token delivered after the comparison value is built
 * @returns A probe which only hands the actual delivery token to the test observer
 */
export function createReplayComparisonTokenProbe(handler: (token: unknown) => void): ReplayProbe {
  const observer = fileURLToPath(new URL('./defaultReplayObserver.ts', import.meta.url));
  return {
    capture: { handler },
    changesEngine: true,
    transform(code, path) {
      if (path.endsWith('/defaultReplay/runDefaultReplay.ts')) {
        const anchor = "else if (operation.kind === 'write')\n            target.setValue(";
        if (code.split(anchor).length !== 2) throw new Error('Missing replay input write anchor');
        return `import { relayFieldNodeInput } from '@/schema-form/core/surface';\n` +
          code.replace(anchor, `else if (operation.kind === 'write' && operation.path === '/tup')
            relayFieldNodeInput(target, operation.value, SetValueOption.Overwrite, () => {});
          ${anchor}`);
      }
      if (!path.endsWith('/delivery/compareDeliveryEmissions.ts')) return code;
      const anchor = '    for (const emission of emissions) {';
      if (code.split(anchor).length !== 2) throw new Error('Missing delivery comparison anchor');
      return `import { replayObserver as tokenObserver } from ${JSON.stringify(observer)};\n` +
        code.replace(anchor, `    if (Array.isArray(stored) && stored.includes(EMPTY_ITEM_COMPARISON) &&
        tokenObserver.current?.handlerCall) {
      tokenObserver.current.internals?.push(['delivery comparison', { token: EMPTY_ITEM_COMPARISON }]);
      replayProbe.handler(EMPTY_ITEM_COMPARISON);
      tokenObserver.current.handlerCall([EMPTY_ITEM_COMPARISON]);
    }
${anchor}`);
    },
  };
}
