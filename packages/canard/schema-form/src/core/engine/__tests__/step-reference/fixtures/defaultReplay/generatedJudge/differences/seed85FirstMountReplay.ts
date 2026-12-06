import type { ReplayScene } from '../../types';

/** Reduced first mount of Round 2 seed 85. Its internal alias channel is released on the unit branch. */
export const seed85FirstMountReplay: ReplayScene = {
  "schema": {
    "type": "object",
    "properties": {
      "holder": {
        "type": "object",
        "properties": {
          "section0": {
            "type": "object",
            "properties": {
              "source": {
                "type": "number",
                "controls": {
                  "injectTo": ((value) => ({ "../target": String(value) })),
                },
              },
              "target": {
                "type": "string",
              },
            },
          },
          "nested1": {
            "type": "object",
            "properties": {
              "section0": {
                "type": "object",
                "properties": {},
                "if": {
                  "properties": {
                    "valid": {
                      "const": true,
                    },
                  },
                },
                "then": {
                  "properties": {
                    "checked": {
                      "type": "number",
                      "default": 21,
                    },
                  },
                },
              },
              "branch1": {
                "type": [
                  "object",
                  "array",
                ],
                "properties": {
                  "n": {
                    "type": "number",
                  },
                },
                "items": {
                  "type": "number",
                },
              },
            },
          },
        },
      },
    },
    "allOf": [
      {
        "controls": {
          "active": "./open === false",
        },
        "properties": {},
      },
    ],
  },
  "value": {
    "holder": {
      "nested1": {
        "section0": {
          "valid": true,
        },
        "branch1": [],
      },
    },
  },
  "context": {},
  "validator": {
    "compile": (() => () => null),
    "compileGuard": (() => (input) => !!input && typeof input === "object" && Reflect.get(input, "valid") === true),
  },
  "operations": [],
};
