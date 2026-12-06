import type { GeneratedReplayDifference } from './readGeneratedReplayDifferences';

/** Node holders observe different effective schema key sets and captured identities at /holder/x. */
export const conflictingVirtualPointerDifference: readonly GeneratedReplayDifference[] = [
  {
    "channel": "node holder · effective schema",
    "actual": 72,
    "expected": 48,
    "path": "/0/1",
  },
  {
    "channel": "node holder · effective schema",
    "actual": 71,
    "expected": 49,
    "path": "/0/2/0/1/1",
  },
  {
    "channel": "node holder · effective schema",
    "actual": 1,
    "expected": 2,
    "path": "/0/2/0/1/2/length",
  },
  {
    "channel": "node holder · effective schema",
    "actual": "type",
    "expected": "fields",
    "path": "/0/2/0/1/2/0/0",
  },
  {
    "channel": "node holder · effective schema",
    "actual": "string",
    "expected": [
      "array",
      50,
      2,
      [
        [
          "0",
          "a",
        ],
        [
          "1",
          "b",
        ],
      ],
    ],
    "path": "/0/2/0/1/2/0/1",
  },
  {
    "channel": "node holder · effective schema",
    "actual": [
      "absent",
    ],
    "expected": [
      "present",
      [
        "type",
        "string",
      ],
    ],
    "path": "/0/2/0/1/2/1",
  },
];
