import type { FormScenario } from "../types";

/** A hidden but active declaration retains its source value. */
export const visiblePreservesValueScenario = {
  name: "controls.visible-preserves-value",
  schema: {
    type: "object",
    properties: {
      secret: { type: "string", controls: { visible: false } },
    },
  },
  initialValue: { secret: "held" },
  steps: [
    {
      action: "setValue",
      path: "/secret",
      value: "edited",
      expect: {
        states: { "/secret": { isVisible: false, isPresent: false } },
        outputValue: { secret: "edited" },
      },
    },
  ],
} satisfies FormScenario;
