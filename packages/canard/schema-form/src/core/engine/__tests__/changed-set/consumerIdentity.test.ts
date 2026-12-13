// What a consumer receives at the readings whose identity-only lines `projectorJournal` and
// `equalButNew` recorded outside the projector record (scene 3 `/scope`, scene 5 `/o`): after each
// step, the value the node exposes and the same member of the root value, each against the step
// before (`same` = the identical object), and the events the node's subscribers received.
import { expect, it } from 'vitest';

import { createCorpus } from './fixtures/corpus/createCorpus';
import { runScene } from './fixtures/corpus/runScene';
import { requireAt } from './fixtures/corpus/writeAt';

/** The observed pointer of each scene. */
const SCENES: Readonly<Record<string, string>> = {
  'scene 3 subtree reset': '/scope',
  'scene 5 flags and a reset predicate in authored order c, a, b': '/o',
};

/** Per scene and step: node value and root member identity against the step before, events. */
const OBSERVED: Readonly<Record<string, readonly string[]>> = {
  'scene 3 subtree reset': [
    'load: {"x":1,"y":2}',
    '1 /scope <- {"x":5}: value new, root member new, events 1',
    '2 /scope resetSubtree(): value new, root member new, events 1',
    '3 /other <- 1: value same, root member same, events 0',
  ],
  'scene 5 flags and a reset predicate in authored order c, a, b': [
    'load: {"m":"m"}',
    '1 /u <- "unrelated": value same, root member same, events 0',
    '2 context change: value same, root member same, events 0',
  ],
};

for (const [name, pointer] of Object.entries(SCENES))
  it(`pins what a consumer receives at ${pointer} in ${name}`, async () => {
    const scene = createCorpus().find((corpusScene) => corpusScene.name === name);
    if (!scene) throw new Error(`Missing corpus scene ${name}`);
    const key = pointer.slice(1);
    const lines: string[] = [];
    let events = 0;
    let before: { node: unknown; member: unknown } | undefined;
    let unsubscribe: (() => void) | undefined;
    await runScene(
      scene,
      () => undefined,
      (root, step) => {
        const node = requireAt(root, pointer);
        unsubscribe ??= node.subscribe(() => events++);
        const rootValue = root.value as Record<string, unknown> | undefined;
        const now = { node: node.value, member: rootValue?.[key] };
        lines.push(before
          ? `${step}: value ${Object.is(before.node, now.node) ? 'same' : 'new'}, root member ${Object.is(before.member, now.member) ? 'same' : 'new'}, events ${events}`
          : `${step}: ${JSON.stringify(now.node)}`);
        before = now;
        events = 0;
      },
    );
    unsubscribe?.();
    expect(lines).toEqual(OBSERVED[name]);
  });
