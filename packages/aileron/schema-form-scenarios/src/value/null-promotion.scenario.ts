import type { FormScenario } from "../types";

/** Writing an object to a null host admits children and fills missing defaults. */
export const nullPromotionScenarios = [
  {
    name: "VALUE-036 loaded null leaves children unfilled until an object write",
    schema: {
      type: ["object", "null"],
      properties: {
        first: { type: "string", default: "hidden" },
        second: { type: "string", default: "sibling" },
      },
    },
    initialValue: null,
    steps: [
      {
        action: "batch",
        steps: [],
        expect: {
          outputValue: null,
          shape: { "/first": "absent", "/second": "absent" },
        },
      },
      {
        action: "setValue",
        path: "",
        value: { first: "typed" },
        expect: {
          outputValue: { first: "typed", second: "sibling" },
          values: { "/second": "sibling" },
        },
      },
    ],
  },
  {
    name: "LANDING-200 an object write promotes caller null and fills the sibling default",
    schema: {
      type: ["object", "null"],
      properties: {
        first: { type: "string", default: "first" },
        second: { type: "string", default: "second" },
      },
    },
    initialValue: { first: "loaded", second: "loaded" },
    steps: [
      {
        action: "setValue",
        path: "",
        value: null,
        expect: {
          outputValue: null,
          shape: { "/first": "absent", "/second": "absent" },
        },
      },
      {
        action: "setValue",
        path: "",
        value: { first: "typed" },
        expect: {
          outputValue: { first: "typed", second: "second" },
          values: { "/second": "second" },
        },
      },
      {
        action: "reset",
        expect: {
          outputValue: { first: "loaded", second: "loaded" },
          defaultValues: { "/first": "loaded", "/second": "loaded" },
        },
      },
    ],
  },
] satisfies readonly FormScenario[];
