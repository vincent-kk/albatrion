import type { ReplayScene } from './types';

/**
 * Two declarations of one pointer conflict. The frozen base and current engine
 * publish different effective schemas. Awaiting the owner's ruling on rejecting
 * this authoring conflict with an error.
 */
export const conflictingVirtualPointerReplay: ReplayScene = {
  "schema": {
    "type": "object",
    "properties": {
      "tick": {
        "type": "number",
      },
      "open": {
        "type": "boolean",
      },
      "holder": {
        "type": "object",
        "properties": {
          "x": {
            "type": "string",
          },
          "a": {
            "type": "number",
          },
          "b": {
            "type": "string",
          },
        },
        "options": {
          "virtual": {
            "x": {
              "fields": [
                "a",
                "b",
              ],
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
    "open": false,
    "holder": {},
  },
  "operations": [
    {
      "kind": "write",
      "path": "/tick",
      "value": 0,
    },
    {
      "kind": "write",
      "path": "/open",
      "value": true,
    },
  ],
  "context": {},
};
