import type { Workload } from './workload-types.mts';

const text = { type: 'string' };
const number = { type: 'number' };
const object = (properties: Record<string, unknown>) => ({ type: 'object', properties });
const box = object({ n: number });

/** Small, gate-free forms, each targeting one refusal at a time. */
export function smallWorkload(family: string, seed: number): Workload | undefined {
  let ordinal = 0;
  const scenario = (schema: Workload['schema'], value: unknown,
    next: (n: number, phase: number) => ReturnType<Workload['operation']>): Workload => ({
    schema,
    initial: { kind: 'load', value },
    operation: () => next(seed + ++ordinal, ordinal % 4),
  });
  const write = (path: string, value: unknown) => ({ path, value });
  const load = (value: unknown) => ({ kind: 'load' as const, value });

  switch (family) {
    case 'plain':
      // Core control for the harness's fault-injection check.
      return scenario(object({ n: number }), { n: seed }, (n) => write('/n', n));
    case 'overlay':
      // MODEL 112: the later selected contribution supplies the default.
      return scenario({
        ...object({ n: { ...number, default: seed } }),
        allOf: [{ properties: { n: { ...number, default: seed + 1 } } }],
      }, {}, (n, phase) => phase === 0 ? load({}) : write('/n', n));
    case 'virtual':
      // MODEL 176: a group write supplies one value per member in the group's order.
      return scenario({
        ...object({ left: number, right: text }),
        options: { virtual: { pair: { fields: ['right', 'left'] } } },
      }, { left: seed, right: 'initial' }, (n, phase) =>
        phase === 0 ? write('/pair', undefined) :
          phase === 1 ? write('/pair', [String(n), n]) : write('/left', n));
    case 'terminal':
      // MODEL 110: a selected terminal object admits no child fields.
      return scenario(object({ box: { ...box, options: { terminal: true } } }),
        { box: { n: seed, extra: '' } }, (n, phase) =>
          write('/box', phase === 0 ? {} : { n, extra: '' }));
    case 'omitEmpty':
      // MODEL 140: explicit false keeps an empty string in the parent's output.
      return scenario(object({ text: { ...text, options: { omitEmpty: false } } }),
        { text: '' }, (n, phase) => write('/text', phase % 2 ? String(n) : ''));
    case 'omitTrailingEmpty':
      // MODEL 140: the local array keeps its positions while output trims the empty suffix.
      return scenario(object({ list: { type: 'array', items: text, options: { omitTrailingEmpty: true } } }),
        { list: [String(seed), '', null] }, (n, phase) =>
          write('/list', phase === 0 ? ['', null] : [String(n), null, String(-n), '']));
    case 'addressedControl':
      // MODEL 5, 39: a fields expression resolves relative to the declaring owner.
      return scenario({
        ...object({ src: number, target: number }),
        controls: { fields: [{ targets: ['target'], controls: { derived: './src + 1' } }] },
      }, { src: seed }, (n, phase) => phase % 2 ? write('/target', -n) : write('/src', n));
    case 'watch':
      // MODEL 199–208: a changed array watch makes a held derived source stale.
      return scenario(object({
        src: number, trigger: number, target: { ...number, controls: { derived: '../src', watch: ['../trigger'] } },
      }), { src: seed, trigger: seed }, (n, phase) =>
        phase % 2 ? write('/target', -n) : write('/trigger', n));
    case 'nullableObject':
      // MODEL 110, 140: null is accepted at the branch and admits no children.
      return scenario(object({ box: { ...box, nullable: true } }), { box: null },
        (n, phase) => write('/box', phase % 2 ? { n } : null));
    case 'derivedContainer':
      // MODEL 208: a selected object formula supplies base values to its children.
      return scenario(object({
        src: number,
        box: { ...box, controls: { derived: '({ n: ../src })' } },
      }), { src: seed }, (n, phase) => phase % 2 ? write('/src', n) : write('/box', { n: -n }));
    case 'containerDefault':
      // MODEL 245, 397: a container default fills an empty place during a load.
      return scenario(object({ box: { ...box, default: { n: seed } } }), {},
        (n, phase) => phase === 0 ? load({}) : write('/box', { n }));
  }
}
