import { flag } from './strategySchemas';
import { strategySwitchSchema } from './strategySwitchSchema';
import type { StrategyHistory } from './types';

/** An opaque child first appears when its enclosing terminal opens. */
export const terminalChildOpening: StrategyHistory = {
  name: 'opening admits an opaque child',
  schema: strategySwitchSchema(
    {
      type: 'object',
      properties: {
        r: { type: 'object', properties: { x: { type: 'number' } } },
      },
      allOf: [
        {
          controls: { active: '/inner' },
          properties: { r: { options: { terminal: true } } },
        },
      ],
    },
    { inner: flag },
  ),
  data: { close: true, inner: true, p: { r: { x: 5 } } },
  operations: [{ path: '/close', value: false }],
  boundaries: 2,
};
