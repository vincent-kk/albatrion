import { describe, expect, it } from 'vitest';

import { REQUIREMENT_FAMILIES } from './fixtures/requirements/requirementFamilies';

/**
 * The checked-in state of every line: `holds` (the scene reads the required readings), `open` (it reads today's
 * readings, which differ) and `undecided` (the required readings are not settled; it reads today's). A change that
 * makes a line hold moves it from `open` to `holds` here in the same commit as its scene.
 */
const LEDGER = {
  holds: [
    'participants of a presence loop',
    'loop without a fixed point',
    'H1',
    'chain mixed 26',
    'chain mixed 51',
    'pass attack P12',
    'chain derived 26',
    'chain derived 51',
    'model audit F2',
    'order attack M4',
    'B4',
    'B5',
    'B6',
    'A derived child reads the object default',
    'A sibling selects the object default before a derived child runs',
    'An entering object takes its default before a derived child runs',
    'A pushed item takes its default before a derived child runs',
    'A derived grandchild reads the object default',
    'An object takes its default before a child reading elsewhere runs',
    'A child injects a value supplied by its object default',
    'M3',
    'model attack C11-A',
    'order attack N1',
    'pass attack P3',
    'fill',
    'stage attack F5',
    'chain default 26',
    'chain default 51',
    'D',
    'X1',
    'X6',
    'X6 array',
    '632',
    'C1 load',
    'M5',
    'chain gate 26',
    'chain gate 51',
    'node flips its own presence',
    'P4: a child gate reads a sibling the root primes out',
    'B1',
    'B2',
    'unsetValue fires again on a fresh load',
    'order attack M3',
    'order attack N5',
    'pass attack P2',
    'order attack C8',
    'order attack N6',
    'order attack M10',
    'order attack M5B',
    'order attack M6',
    'order attack M7',
    'order attack M11',
    'pass attack P13',
    'model audit F3',
    'order attack N4',
    'order attack M2',
    'pass attack P9',
    'B9',
    'X2',
    'X3',
    'GAP-1',
    'middle-pass write',
    'H2',
    'derived write on a node present only in a middle pass',
    'B3',
    'M4',
    'order attack M1',
    'order attack M8',
    'pass attack P1',
    'model attack C3',
    'model audit F1',
    'order attack M9',
    'pass attack P6',
    'pass attack P7',
    'pass attack P5',
    'stage attack F1',
    'stage attack F4',
  ],
  open: [
    'stage attack F3',
    'X5',
    'conditions that negate each other',
    'unreachable fixed point',
  ],
  undecided: ['pass attack P10', 'model attack C1'],
};

/** The sheet state of a scene's boundary state. */
const SHEET_STATE = {
  expected: 'holds',
  known: 'open',
  open: 'undecided',
} as const;

describe('settlement requirement ledger', () => {
  it('lists every line under the state its scene declares', () => {
    const recorded: Record<keyof typeof LEDGER, string[]> = {
      holds: [
        'chain derived 26',
        'chain derived 51',
        'model audit F2',
        'order attack M4',
        'B4',
        'B5',
        'B6',
      ],
      open: [],
      undecided: [],
    };
    for (const { line, scene } of Object.values(REQUIREMENT_FAMILIES).flat())
      recorded[SHEET_STATE[scene.state]].push(line);
    for (const lines of Object.values(recorded)) lines.sort();
    expect(recorded).toEqual({
      holds: [
        'chain derived 26',
        'chain derived 51',
        'model audit F2',
        'order attack M4',
        'B4',
        'B5',
        'B6',
        ...LEDGER.holds,
      ].sort(),
      open: [...LEDGER.open].sort(),
      undecided: [...LEDGER.undecided].sort(),
    });
  });

  it('gives every line and every scene one entry', () => {
    const entries = Object.values(REQUIREMENT_FAMILIES).flat();
    const lines = entries.map(({ line }) => line);
    const ids = entries.map(({ scene }) => scene.id);
    expect(
      lines.filter((line, index) => lines.indexOf(line) !== index),
    ).toEqual([]);
    expect(ids.filter((id, index) => ids.indexOf(id) !== index)).toEqual([]);
  });
});
