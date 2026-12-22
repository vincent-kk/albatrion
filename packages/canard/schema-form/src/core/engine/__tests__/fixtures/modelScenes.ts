import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/** One wave the model printed. */
export interface ModelWave {
  readonly input: string;
  readonly wave: number;
  readonly values: readonly string[];
  readonly derived: string;
  readonly inject: string;
  readonly settled: boolean;
}
/** A scene of `tools/model-scenes/scenes.json` with the model's output. */
export interface ModelScene {
  readonly name: string;
  readonly schema: Record<string, unknown>;
  readonly initial: unknown;
  readonly steps: readonly Record<string, unknown>[];
  readonly watch: readonly string[];
  /** Function text by schema pointer. */
  readonly handlers?: Record<string, string>;
  readonly expected: {
    readonly own?: readonly string[][];
    readonly public?: readonly string[][];
    readonly waves?: readonly ModelWave[];
    readonly error?: string;
    readonly keeps?: { readonly own: string[]; readonly public: string[] };
  };
}
/** An `inject` function of a scene. */
export type SceneHandler = (
  value: unknown,
  context: { readonly dataPath: string; readonly rootValue: unknown },
) => Record<string, unknown> | undefined;

/** Read every scene. */
export const readModelScenes = (): ModelScene[] =>
  JSON.parse(
    readFileSync(
      resolve(__dirname, '../../../../../tools/model-scenes/scenes.json'),
      'utf8',
    ),
  );

/** Install the scene's handlers at their schema pointers. */
export function installHandlers(
  { schema, handlers = {} }: ModelScene,
  wrap: (handler: SceneHandler) => SceneHandler = (handler) => handler,
): Record<string, unknown> {
  const document = structuredClone(schema);
  for (const [pointer, source] of Object.entries(handlers)) {
    const target = pointer
      .split('/')
      .slice(1)
      .reduce<any>((value, name) => value[name], document);
    target.controls = {
      ...target.controls,
      inject: wrap(new Function('return ' + source)()),
    };
  }
  return document;
}

/** Spell a value as the model prints it. */
export function showValue(value: unknown): string {
  if (Array.isArray(value)) return 'length=' + value.length;
  if (typeof value === 'object' && value !== null) return 'object';
  return value === undefined ? 'undefined' : JSON.stringify(value);
}
