import { mountForm } from '../corpus/mountForm';
import type { CorpusScene } from '../corpus/types';
import { writeAt } from '../corpus/writeAt';

/** Derived readers of reviewer scene 7.9. */
const READERS = 8;

/**
 * Scenes for the code check of the slice 6 design: H1 on reviewer scene 7.9 rebuilt as a corpus
 * scene, M3 a not live occurrence kept across an unrelated write, M6 two occurrences at one slot.
 * @returns The scenes, named by their finding
 */
export function createFindingScenes(): Record<'H1' | 'M3' | 'M6' | 'M6b', CorpusScene> {
  const readers = Object.fromEntries(
    Array.from({ length: READERS }, (_, index) => [
      `r${index}`,
      { type: 'number', controls: { derived: '../d/k + 1' } },
    ]),
  );
  return {
    H1: {
      name: 'H1 reviewer scene 7.9: derived object rebuilt with the same content',
      mount: () =>
        mountForm(
          {
            type: 'object',
            properties: {
              t: { type: 'number' },
              d: {
                type: 'object',
                options: { terminal: true },
                controls: { derived: '../t > 0 ? ({ k: 1 }) : ({ k: 0 })' },
              },
              ...readers,
            },
          },
          { t: 1 },
        ),
      steps: [writeAt('/t', 2)],
    },
    M3: {
      name: 'M3 a not live occurrence across an unrelated write',
      mount: () =>
        mountForm(
          {
            type: 'object',
            properties: {
              on: { type: 'boolean' },
              o: {
                type: 'object',
                properties: {
                  a: { type: 'number' },
                  b: { type: 'number', controls: { active: '../../on' } },
                },
              },
            },
          },
          { on: false, o: { a: 1, b: 2 } },
        ),
      steps: [writeAt('/o/a', 5), writeAt('/o/a', 6)],
    },
    M6: {
      name: 'M6 an object and an array alternative at one slot',
      mount: () =>
        mountForm(
          {
            type: 'object',
            properties: {
              x: {
                type: ['object', 'array'],
                properties: { '0': { type: 'string' } },
                items: { type: 'string' },
              },
            },
          },
          { x: { '0': 'a' } },
        ),
      steps: [writeAt('/x', ['b']), writeAt('/x', { '0': 'c' })],
    },
    M6b: {
      name: 'M6 a four-kind union switched through its kinds',
      mount: () =>
        mountForm(
          {
            type: 'object',
            properties: {
              u: {
                type: ['object', 'array', 'string', 'null'],
                properties: { a: { type: 'string' } },
                items: { type: 'string' },
              },
            },
          },
          { u: { a: 'a' } },
        ),
      steps: [writeAt('/u', ['b']), writeAt('/u', 's'), writeAt('/u', null), writeAt('/u', { a: 'c' })],
    },
  };
}
