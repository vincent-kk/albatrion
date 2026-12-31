import { describe, expect, it } from 'vitest';

import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';
import type { FieldNode } from '@/schema-form/core/surface';
import { SetValueOption } from '@/schema-form/core/surface';
import { FormErrorCode } from '@/schema-form/errors';

import { nodeFromJSONSchema } from '../../../__tests__/fixtures/nodeFromJSONSchema';
import {
  type ModelScene,
  type SceneHandler,
  installHandlers,
  readModelScenes,
  showValue,
} from './fixtures/modelScenes';

/** What one handler returned, spelled as the model prints its requests. */
type Requests = string[];

/** Record the requests a handler makes, with their destinations resolved from the declaring field. */
const recordInto =
  (requests: Requests) =>
  (handler: SceneHandler): SceneHandler =>
  (value, context) => {
    const result = handler(value, context);
    for (const [pointer, written] of Object.entries(result ?? {})) {
      const names = context.dataPath.split('/').slice(1);
      for (const name of pointer.split('/').filter(Boolean))
        if (name === '..') names.pop();
        else names.push(name);
      requests.push('#/' + names.join('/') + '=' + showValue(written));
    }
    return result;
  };

/** Apply one scene step through the public node surface. */
function applyStep(root: FieldNode, step: Record<string, unknown>): void {
  const [mode, argument] = Object.entries(step)[0]!;
  if (mode === 'merge')
    return void root.setValue(argument, SetValueOption.Merge);
  if (mode === 'overwrite')
    return void root.setValue(argument, SetValueOption.Overwrite);
  const [target, ...parameters] = argument as [
    string | (string | number)[],
    ...unknown[],
  ];
  const pointer = '/' + (Array.isArray(target) ? target : [target]).join('/');
  const node: any = root.find(pointer);
  if (mode === 'set') return void node.setValue(parameters[0]);
  if (mode === 'delete') return void node.setValue(undefined);
  node[mode](...parameters);
}

/** Read the watched fields as an input component and as the form output see them. */
function readWatched(root: FieldNode, watch: readonly string[]) {
  const nodes = watch.map((path) => root.find(path));
  const published = (path: string) =>
    path
      .split('/')
      .slice(1)
      .reduce<any>((value, name) => value?.[name], root.outputValue);
  return {
    own: nodes.map((node) => (node ? showValue(node.value) : 'off')),
    public: nodes.map((node, index) =>
      node ? showValue(published(watch[index]!)) : 'off',
    ),
  };
}

/** A refused form is a missing feature, never the failure a limit scene expects. */
const isRefusal = (error: unknown): boolean =>
  (error as { details?: { refusal?: string } }).details?.refusal !== undefined;

/** The positions a handler writes to without a row there. The model writes nothing, and the engine also reports them. */
const MISSING_POSITIONS: Readonly<Record<string, readonly string[]>> = {
  'inject-beyond-length': ['/rows/1'],
};

/**
 * Replay a scene on the engine, keeping only what an outside reader can compare.
 * @param scene - The scene.
 * @param missing - Gains the address of every reported position; the input stays.
 */
function replayOnEngine(scene: ModelScene, missing: string[]) {
  const requests: Requests = [];
  const document = installHandlers(scene, recordInto(requests));
  const own: string[][] = [];
  const published: string[][] = [];
  const injected: Requests[] = [];
  let root: FieldNode;
  const settle = (): void => {
    const reading = readWatched(root, scene.watch);
    own.push(reading.own);
    published.push(reading.public);
    injected.push(requests.splice(0));
  };
  try {
    root = nodeFromJSONSchema({
      jsonSchema: document as any,
      defaultValue: scene.initial as any,
      validator: createTestValidator(),
    }) as unknown as FieldNode;
  } catch (error) {
    if (scene.expected.error === undefined || isRefusal(error)) throw error;
    return { failedInput: 'boot' };
  }
  settle();
  for (const [index, step] of scene.steps.entries()) {
    try {
      applyStep(root, step);
    } catch (error: any) {
      if (error.code === FormErrorCode.InjectTargetMissing)
        missing.push(error.details.path);
      else if (scene.expected.error === undefined) throw error;
      else
        return {
          failedInput: Object.keys(step)[0] + ' ' + (index + 1),
          keeps: readWatched(root, scene.watch),
        };
    }
    settle();
  }
  return { own, public: published, injected };
}

/** Restate the model's output in the same terms. */
function expectedOf({ steps, expected }: ModelScene) {
  if (expected.error !== undefined) {
    const failedInput = expected.error.replace(/ wave limit \d+$/, '');
    return expected.keeps
      ? { failedInput, keeps: expected.keeps }
      : { failedInput };
  }
  const labels = [
    'boot',
    ...steps.map((step, index) => Object.keys(step)[0] + ' ' + (index + 1)),
  ];
  return {
    own: expected.own,
    public: expected.public,
    injected: labels.map((label) =>
      expected
        .waves!.filter(({ input, inject }) => input === label && inject !== '-')
        .flatMap(({ inject }) => inject.split(', ')),
    ),
  };
}

describe('settlement engine', () => {
  it.each(readModelScenes().map((scene) => [scene.name, scene] as const))(
    'settles the model scene %s',
    (_, scene) => {
      const missing: string[] = [];
      expect(replayOnEngine(scene, missing)).toStrictEqual(expectedOf(scene));
      expect(missing).toEqual(MISSING_POSITIONS[scene.name] ?? []);
    },
  );
});
