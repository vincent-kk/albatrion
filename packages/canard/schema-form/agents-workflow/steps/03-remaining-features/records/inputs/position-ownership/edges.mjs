import { writeFileSync } from 'node:fs';
const number = { type: 'number' };
const object = (properties, rest = {}) => ({ type: 'object', properties, ...rest });
const cell = object({ token: number });
const choices = {
  ordinary: { items: cell },
  prefix: { prefixItems: [cell, cell] },
  tail: { prefixItems: [cell], items: cell },
  opaque: { prefixItems: [cell] },
  guarded: { items: { ...cell, controls: { active: '/allow === 1' } } },
  guardedChild: { items: object({ token: { ...number, controls: { active: '/allow === 1' } } }) },
  guardedFragment: {
    items: object(
      {},
      { allOf: [{ controls: { active: '/allow === 1' }, properties: { token: number } }] },
    ),
  },
  nullable: { items: { ...cell, type: ['object', 'null'] } },
  terminal: { items: { ...cell, options: { terminal: true } } },
};
const forms = [];
for (const [name, edges] of Object.entries(choices))
  for (const kind of ['push', 'append', 'replace', 'merge', 'overwrite']) {
    const schema = object({
      rack: { type: 'array', ...edges },
      allow: number,
      indicator: { ...number, default: 5, controls: { active: '/rack/1/token === 7' } },
    });
    const initial = { rack: [{ token: 1 }], allow: 1 };
    for (const input of ['object', 'null', 'no-row']) {
      const supplied = input === 'object' ? [{ token: '7', extra: 8 }] : input === 'null' ? [null] : [];
      const rack = initial.rack.concat(supplied);
      const command =
        kind === 'push'
          ? { push: ['rack', ...supplied] }
          : kind === 'append'
            ? { insert: ['rack', 1, ...supplied] }
            : kind === 'replace'
              ? { set: ['rack', rack] }
              : { [kind]: { rack, allow: 1 } };
      forms.push({
        name: ['edges', kind, name, input].join('/'),
        schema,
        initial,
        steps: [command, { set: ['allow', 0] }, { set: ['allow', 1] }, { pop: ['rack'] }],
      });
    }
  }
for (const [name, edges] of Object.entries(choices))
  for (const action of [
    'pop',
    'clear',
    'insert-with-shift',
    'remove-with-shift',
    'insert-outside',
    'push-empty',
  ]) {
    const schema = object({ rack: { type: 'array', ...edges }, allow: number });
    const initial = { rack: [null, { token: '7' }], allow: 1 };
    const move = {
      pop: { pop: ['rack'] },
      clear: { clear: ['rack'] },
      'insert-with-shift': { insert: ['rack', 0] },
      'remove-with-shift': { remove: ['rack', 0] },
      'insert-outside': { insert: ['rack', 4, { token: 8 }] },
      'push-empty': { push: ['rack'] },
    };
    forms.push({
      name: 'edges/' + action + '/' + name,
      schema,
      initial,
      steps: [move[action], { set: ['allow', 0] }, { set: ['allow', 1] }],
    });
  }
writeFileSync('edges.forms.jsonl', forms.map((row) => JSON.stringify(row)).join('\n') + '\n');
