/**
 * Print random forms of `handled-regions` of the boundary table, one JSON object a line, without the answers of the model:
 * `node handled-regions.mjs <first seed> <count> [mixed]`. One or two recursive definitions stand at two to four places
 * under different conditions, in a field, a list, a tuple or a fragment, and handlers of their fields write inside and
 * outside. A form uses one way to hold the definition again, and several with `mixed`. In the table the seeds from
 * 800,000 are mixed. It leaves out the steps the model does not take and the forms it does not answer.
 */
import { createDice } from '../dice.mjs';

const [first, count, isMixed] = process.argv.slice(2);
const N = { type: 'number' };
function create(seed) {
  const { chance, pick, count } = createDice(seed * 104729 + 17);
  const act = (active, more = {}) => ({
    ...more,
    controls: { ...more.controls, active },
  });
  const orNull = (properties, more = {}) => ({
    type: ['object', 'null'],
    properties,
    ...more,
  });
  const obj = (properties, more = {}) => ({
    type: 'object',
    properties,
    ...more,
  });
  const names = chance(0.35) ? ['A', 'B'] : ['A'];
  const ref = (name) => ({ $ref: '#/$defs/' + name });
  const any = () => ref(pick(names));
  const own = () =>
    pick([
      './v === 1',
      './v !== 1',
      './w === 1',
      '/on === 1',
      '/on === 2',
      '/m !== 1',
      './v === 1 && ./w !== 1',
    ]);
  const beside = () =>
    pick(['../v === 1', '../v !== 2', '../w === 1', '/on === 1', '/m === 1']);
  const outer = () =>
    pick(['../v === 1', '../../v === 1', '../../on !== 2', '../../../v !== 1']);
  /** A child that holds the definition again. */
  const shape = pick([0, 0, 0, 7, 7, 8, 9]);
  const link = (target = any()) => {
    const kind = isMixed ? count(0, 9) : shape === 0 ? count(0, 6) : shape;
    if (kind < 4) return target;
    if (kind < 6) return act(beside(), { ...target });
    if (kind === 6)
      return {
        ...target,
        properties: { z: { ...N, default: count(1, 3) } },
        ...(chance(0.4) && { controls: { active: beside() } }),
      };
    if (kind === 7)
      return {
        type: 'array',
        items: target,
        ...(chance(0.5) && { controls: { active: beside() } }),
      };
    if (kind === 8)
      return {
        type: 'array',
        prefixItems: Array.from({ length: count(1, 2) }, () => target),
        ...(chance(0.5) && { items: target }),
        ...(chance(0.4) && { controls: { active: beside() } }),
      };
    return obj(
      { x: target },
      chance(0.6) ? { controls: { active: beside() } } : {},
    );
  };
  const $defs = {};
  for (const name of names) {
    const properties = { v: N, w: N };
    if (chance(0.5))
      properties.h = act(pick([beside(), outer()]), {
        ...N,
        ...(chance(0.5) && { default: 3 }),
      });
    const more = {};
    if (chance(0.55)) properties.next = link();
    const pieces = [];
    for (let index = 0; index < count(0, 3); index++) {
      const inside = {};
      if (chance(0.7))
        inside.next =
          shape === 0 || isMixed
            ? pick([
                () => ({
                  ...any(),
                  properties: {
                    [pick(['z', 'y'])]: { ...N, default: count(1, 5) },
                  },
                }),
                link,
                any,
              ])()
            : link();
      if (chance(0.35)) inside.u = { ...N, default: count(1, 9) };
      if (chance(0.25)) inside.kids = { type: 'array', items: any() };
      const piece = { properties: inside };
      if (chance(0.15))
        piece.allOf = [act(own(), { properties: { t: { ...N, default: 4 } } })];
      pieces.push(chance(0.85) ? act(own(), piece) : piece);
    }
    if (pieces.length) more.allOf = pieces;
    else if (chance(0.3)) {
      properties.kind = N;
      more.controls = { discriminator: 'kind' };
      more.oneOf = [0, 1].map((tag) => ({
        properties: {
          kind: { ...N, const: tag },
          ...(chance(0.7) && { next: link() }),
          ...(chance(0.4) && { ['b' + tag]: { ...N, default: tag + 1 } }),
        },
      }));
    }
    if (!properties.next && !JSON.stringify(more).includes('$ref'))
      properties.next = link();
    $defs[name] = orNull(properties, more);
  }
  const gate = () =>
    pick(['./on === 1', './on === 2', './on !== 1', './m === 1']);
  const down = (text) => text.replace('./', '../');
  const properties = { on: N, m: N, v: N };
  const allOf = [];
  const places = count(2, 4);
  const paths = [];
  for (let index = 0; index < places; index++) {
    const name = 'p' + index;
    const target = any();
    const at = pick([
      () => {
        properties[name] = target;
        return [name, 'one'];
      },
      () => {
        properties[name] = act(down(gate()), { ...target });
        return [name, 'one'];
      },
      () => {
        properties[name] = obj(
          { e: target, ...(chance(0.4) && { in: obj({ f: target }) }) },
          chance(0.8) ? { controls: { active: down(gate()) } } : {},
        );
        return [name, 'box'];
      },
      () => {
        allOf.push(act(gate(), { properties: { [name]: target } }));
        return [name, 'one'];
      },
      () => {
        allOf.push(
          act(gate(), {
            properties: {
              [name]: { ...target, properties: { z: { ...N, default: 5 } } },
            },
          }),
        );
        return [name, 'one'];
      },
      () => {
        properties[name] = {
          ...target,
          properties: {
            z: { ...N, default: 6 },
            ...(shape === 0 &&
              chance(0.4) && {
                next: { properties: { q: { ...N, default: 8 } } },
              }),
          },
        };
        return [name, 'one'];
      },
      () => {
        properties[name] = {
          type: 'array',
          items: target,
          ...(chance(0.6) && { controls: { active: down(gate()) } }),
        };
        return [name, 'list'];
      },
      () => {
        properties[name] = {
          type: 'array',
          prefixItems: [target, ...(chance(0.5) ? [target] : [])],
          ...(chance(0.5) && { items: target }),
          ...(chance(0.5) && { controls: { active: down(gate()) } }),
        };
        return [name, 'list'];
      },
      () => {
        properties[name] = obj(
          { v: N },
          {
            allOf: [
              act('./v === 1', { properties: { e: target } }),
              act(pick(['./v === 1', './v !== 1']), {
                properties: { e: target },
              }),
            ],
          },
        );
        return [name, 'box'];
      },
      () => {
        allOf.push(
          act(gate(), { properties: { [name]: target } }),
          act(gate(), {
            properties: {
              [name]: { ...target, properties: { y: { ...N, default: 7 } } },
            },
          }),
        );
        return [name, 'one'];
      },
    ])();
    paths.push(at);
  }
  const number = () => pick([0, 1, 1, 1, 2]);
  const node = (depth) => {
    if (depth === 0) return chance(0.3) ? null : { v: number() };
    const value = { v: number(), w: number() };
    if (chance(0.2)) value.kind = pick([0, 1]);
    if (chance(0.15)) value.h = 2;
    if (chance(0.1)) value.z = 9;
    const text = JSON.stringify($defs);
    const isList =
      (shape === 7 ||
        shape === 8 ||
        (isMixed && /"next":\{"type":"array"/.test(text))) &&
      chance(0.85);
    const isBox = shape === 9 && chance(0.85);
    if (chance(0.9))
      value.next = isList
        ? Array.from({ length: count(0, 2) }, () => node(depth - 1))
        : isBox
          ? { x: node(depth - 1) }
          : node(depth - 1);
    if (/"kids"/.test(text) && chance(0.4)) value.kids = [node(depth - 1)];
    return value;
  };
  const give = (kind) =>
    kind === 'one'
      ? node(chance(0.3) ? 3 : count(1, 2))
      : kind === 'list'
        ? Array.from({ length: count(1, 2) }, () => node(count(1, 2)))
        : {
            v: number(),
            e: node(chance(0.3) ? 3 : count(1, 2)),
            ...(chance(0.4) && { in: { f: node(count(1, 2)) } }),
          };
  const initial = { on: number(), m: number(), v: number() };
  for (const [name, kind] of paths)
    if (chance(0.85)) initial[name] = give(kind);
  const steps = Array.from({ length: count(2, 4) }, () =>
    pick([
      () => ({ set: ['on', number()] }),
      () => ({ set: ['on', count(1, 2)] }),
      () => ({ set: ['m', number()] }),
      () => ({ set: ['v', number()] }),
      () => {
        const [name, kind] = pick(paths);
        const inner = pick(['v', 'w']);
        return {
          set: [
            kind === 'one'
              ? [name, inner]
              : kind === 'list'
                ? [name, 0, inner]
                : [name, 'e', inner],
            number(),
          ],
        };
      },
      () => {
        const [name, kind] = pick(paths);
        return {
          set: [
            kind === 'one'
              ? [name, 'next', 'v']
              : kind === 'list'
                ? [name, 0, 'next', 'v']
                : [name, 'e', 'next', 'v'],
            number(),
          ],
        };
      },
      () => {
        const [name, kind] = pick(paths);
        return { merge: { [name]: give(kind) } };
      },
      () => {
        const next = { on: number(), m: number() };
        for (const [name, kind] of paths)
          if (chance(0.7)) next[name] = give(kind);
        return { overwrite: next };
      },
    ])(),
  );
  return {
    schema: {
      type: 'object',
      properties,
      ...(allOf.length && { allOf }),
      $defs,
    },
    initial,
    steps,
  };
}
function addHandlers(seed) {
  const form = create(seed);
  const { chance, pick, many } = createDice(seed * 7919 + 5);
  const properties = { ...form.schema.properties, o: N, q: N };
  const watched = [];
  const collect = (schema, path) => {
    for (const [name, child] of Object.entries(schema.properties ?? {}))
      if (child.type === 'number')
        watched.push([`${path}/properties/${name}`, name]);
    (schema.allOf ?? []).forEach((piece, index) =>
      collect(piece, `${path}/allOf/${index}`),
    );
    (schema.oneOf ?? []).forEach((piece, index) =>
      collect(piece, `${path}/oneOf/${index}`),
    );
  };
  for (const [name, definition] of Object.entries(form.schema.$defs))
    collect(definition, '#/$defs/' + name);
  // The last writer of /o and /q shows; a sum of 0 writes what the handler watches, so the order of the handlers shows too.
  const targets = [
    '/o',
    '/o',
    '/o',
    '/q',
    '/q',
    '../w',
    '../h',
    '../next/v',
    '../next/w',
    '/on',
    '/m',
  ];
  const write = () =>
    Object.fromEntries(
      many(1, 2, () => pick(targets)).map((to) => [
        to,
        to === '/o' || to === '/q'
          ? pick([{ add: 0 }, { add: 0 }, 1, 2, 3, 4])
          : pick([0, 1, 1, 2]),
      ]),
    );
  const inject = Object.fromEntries(
    many(1, 3, () => pick(watched)).map(([place]) => [
      place,
      [{ ...(chance(0.35) && { when: pick([1, 1, 2]) }), write: write() }],
    ]),
  );
  return {
    schema: { ...form.schema, properties },
    inject,
    initial: { ...form.initial, o: 0, ...(chance(0.5) && { q: 0 }) },
    steps: form.steps,
  };
}
for (let seed = Number(first); seed < Number(first) + Number(count); seed++)
  console.log(
    JSON.stringify({ name: 'handled-regions/' + seed, ...addHandlers(seed) }),
  );
