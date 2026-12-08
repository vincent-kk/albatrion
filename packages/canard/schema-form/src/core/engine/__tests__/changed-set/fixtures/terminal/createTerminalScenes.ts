import { mountForm } from '../corpus/mountForm';
import type { CorpusScene } from '../corpus/types';
import { writeAt } from '../corpus/writeAt';

/** The host of facts s2c: an object that closes to terminal while `../on` holds. */
const closingHost = {
  type: 'object',
  properties: { k: { type: 'string' } },
  allOf: [{ controls: { active: '../on' }, options: { terminal: true } }],
} as const;

/**
 * Reviewer scene 3: when `on` turns true the host closes, and the injection of `on` writes
 * `/other` and then `/c` in one reaction step, so the second write is judged while the payload
 * is staged.
 * @param name - Scene name
 * @param written - Value the injection writes to `/c`
 * @returns The scene
 */
const createSecondWriteScene = (
  name: string,
  written: unknown,
): CorpusScene => ({
  name,
  mount: () =>
    mountForm(
      {
        type: 'object',
        properties: {
          on: {
            type: 'boolean',
            controls: {
              injectTo: (value: unknown) =>
                value === true ? { '../other': 1, '../c': written } : {},
            },
          },
          other: { type: 'number' },
          c: closingHost,
        },
      },
      { on: false, c: { k: 'a' } },
    ),
  steps: [writeAt('/on', true)],
});

/**
 * The scenes reviewer section 6 adds to design 4 scene d: a second write to a closing host in
 * one reaction step (a fitting and a misfit value), and a host that closes in one Solve and
 * departs in the next Solve of the same operation.
 * @returns Scenes named for what each pins
 */
export function createTerminalScenes(): CorpusScene[] {
  return [
    createSecondWriteScene('terminal second write fits the closing host', {
      k: 'z',
    }),
    createSecondWriteScene(
      'terminal second write is a misfit of the closing host',
      'text',
    ),
    {
      name: 'terminal host closes, then departs in the same operation',
      mount: () =>
        mountForm(
          {
            type: 'object',
            properties: {
              on: {
                type: 'boolean',
                controls: {
                  injectTo: (value: unknown) =>
                    value === true ? { '../hide': true } : {},
                },
              },
              hide: { type: 'boolean' },
              c: {
                ...closingHost,
                controls: { active: '../hide !== true' },
              },
            },
          },
          { on: false, c: { k: 'a' } },
        ),
      steps: [writeAt('/on', true)],
    },
  ];
}
