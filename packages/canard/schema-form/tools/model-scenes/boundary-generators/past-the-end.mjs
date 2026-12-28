/**
 * Print the forms drawn for the origins `past-the-end` and `row-readers`, one JSON form per line, without the model's
 * answers: `node tools/model-scenes/boundary-generators/past-the-end.mjs`. In the first a list loses rows, or a handler writes
 * past its end; in the second a field outside reads a row of a list that shows, hides or changes its type.
 * `boundary-answers.jsonl` holds a part of them. The draws depend on their order, so a change here gives other forms.
 */
const mulberry = (a) => () => {
  a |= 0;
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
for (const family of ['past-the-end', 'row-readers']) {
  const rnd = mulberry(family === 'past-the-end' ? 991 : 4242);
  const pk = (a) => a[Math.floor(rnd() * a.length)];
  const num0 = { type: 'number' };
  const mkForm = (i) => {
    const inj = rnd() < 0.35; // handlers only without conditions
    const rowProps = { v: num0 };
    if (rnd() < 0.8)
      rowProps.d = {
        ...num0,
        controls: { derived: pk(['/k + 1', '/k', '../v + /k', '../v']) },
      };
    let item =
      rnd() < 0.8
        ? { type: 'object', properties: rowProps }
        : { ...num0, controls: { derived: '/k + 1' } };
    if (item.type === 'object' && !inj && rnd() < 0.3)
      item = {
        ...item,
        allOf: [
          {
            controls: {
              active: pk(['/k === 2', './v === 1', './v === undefined']),
            },
            properties: {
              w: {
                ...num0,
                ...(rnd() < 0.5
                  ? { default: 7 }
                  : { controls: { derived: '/k' } }),
              },
            },
          },
        ],
      };
    if (rnd() < 0.2)
      item = {
        type: 'object',
        properties: { m: { type: 'array', items: item } },
      };
    const L = { type: rnd() < 0.25 ? ['array', 'null'] : 'array', items: item };
    if (rnd() < 0.45)
      L.controls = {
        derived: pk([
          '/k > 1 ? [] : undefined',
          '/k > 1 ? [{"v":1}] : [{"v":1},{"v":2}]',
          '/k === 2 ? null : undefined',
          '/k === 3 ? [{"v":5},{"v":6},{"v":7}] : []',
        ]),
      };
    if (rnd() < 0.15 && !L.controls) L.default = [{ v: 9 }];
    const nest = rnd() < 0.4,
      o = nest
        ? {
            type: rnd() < 0.5 ? ['object', 'null'] : 'object',
            properties: { q: num0 },
          }
        : null;
    const props = { k: num0, on: num0, z: num0 };
    const lp = nest ? ['o', 'l'] : ['l'];
    const gate = !inj && rnd() < 0.75;
    let allOf = [];
    if (gate) {
      const cond = pk(['/on === 1', '/on !== 0', '/k > 1', '/on === /k']);
      if (nest) {
        if (rnd() < 0.5) {
          props.o = {
            ...o,
            allOf: [{ controls: { active: cond }, properties: { l: L } }],
          };
        } else {
          props.o = o;
          allOf = [
            {
              controls: { active: cond },
              properties: { o: { type: o.type, properties: { l: L } } },
            },
          ];
        }
      } else if (rnd() < 0.5)
        props.l = { ...L, controls: { ...L.controls, active: cond } };
      else allOf = [{ controls: { active: cond }, properties: { l: L } }];
    } else if (nest) props.o = { ...o, properties: { ...o.properties, l: L } };
    else props.l = L;
    const val = () =>
      pk([
        [],
        [{ v: 1 }],
        [{ v: 1 }, { v: 2 }],
        [{ v: 3 }, { v: 4 }, { v: 5 }],
        null,
        7,
      ]);
    const doc = (full) => {
      const d = {};
      if (full || rnd() < 0.5) d.k = pk([0, 1, 2, 3]);
      if (full || rnd() < 0.6) d.on = pk([0, 1, 2]);
      if (rnd() < 0.55) {
        if (nest)
          d.o =
            rnd() < 0.2 ? null : { l: val(), ...(rnd() < 0.3 ? { q: 1 } : {}) };
        else d.l = val();
      }
      return d;
    };
    const steps = [];
    for (let s = 0; s < 4; s++)
      steps.push(
        rnd() < 0.5
          ? { merge: doc(false) }
          : rnd() < 0.4
            ? { set: [['k'], pk([0, 1, 2, 3])] }
            : rnd() < 0.5
              ? { set: [['on'], pk([0, 1, 2])] }
              : { overwrite: doc(true) },
      );
    const f = {
      name: 'past-the-end/' + i,
      schema: {
        type: 'object',
        properties: props,
        ...(allOf.length ? { allOf } : {}),
      },
      initial: doc(true),
      steps,
    };
    if (inj) {
      const base = '/' + lp.join('/');
      f.inject = {
        '/properties/k': [
          {
            write: Object.fromEntries([
              [
                base +
                  '/' +
                  pk([0, 1, 2]) +
                  (item.type === 'object' && item.properties.v ? '/v' : ''),
                { add: 1 },
              ],
              ...(rnd() < 0.4
                ? [[base, { value: pk([[], [{ v: 8 }], null]) }]]
                : []),
            ]),
          },
        ],
      };
    }
    return f;
  };
  const out = [],
    seen = new Set();
  if (family === 'past-the-end')
    for (let i = 0; out.length < 2500; i++) {
      const t = JSON.stringify(mkForm(i))
        .replace(/\/on === \/k/g, '/on === 2')
        .replace(/"\/k > 1"/g, '"/k === 1"')
        .replace(/\.\.\/v \+ \/k/g, '../v + 1');
      const g = JSON.parse(t);
      // Formulas of lists and of rows themselves are refused in step 01.
      const strip = (n) => {
        if (!n || typeof n !== 'object') return;
        if (
          (n.type === 'array' || Array.isArray(n.type)) &&
          n.controls?.derived
        ) {
          delete n.controls.derived;
          if (!Object.keys(n.controls).length) delete n.controls;
        }
        if (n.items?.controls?.derived) delete n.items.controls;
        for (const v of Object.values(n)) strip(v);
      };
      strip(g.schema);
      if (g.inject) {
        const e = Object.entries(g.inject['/properties/k'][0].write).map(
          ([k, v]) => [
            k,
            v.value !== undefined
              ? v.value === null
                ? { clear: 1 }
                : { give: v.value }
              : pk([5, { clear: 1 }, { add: 1 }]),
          ],
        );
        if (rnd() < 0.5) e.reverse();
        g.inject = {
          '#/properties/k': [
            {
              ...(rnd() < 0.4 ? { when: pk([1, 2]) } : {}),
              write: Object.fromEntries(e),
            },
          ],
        };
      }
      const { name, ...r } = g,
        k = JSON.stringify(r);
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(g);
    }
  else
    for (let i = 0; out.length < 1500; i++) {
      const deep = rnd() < 0.3,
        ofObj = rnd() < 0.75;
      const at = deep ? '/l/0/m/0' : '/l/' + pk([0, 0, 1]),
        leaf = ofObj ? at + '/v' : at;
      let item = ofObj
        ? {
            type: 'object',
            properties: {
              v: { ...num0, ...(rnd() < 0.2 ? { default: 4 } : {}) },
              ...(rnd() < 0.5
                ? {
                    d: {
                      ...num0,
                      controls: { derived: pk(['/k + 1', '../v + 1']) },
                    },
                  }
                : {}),
            },
          }
        : num0;
      if (deep)
        item = {
          type: 'object',
          properties: { m: { type: 'array', items: item } },
        };
      const L = {
        type: 'array',
        items: item,
        ...(rnd() < 0.3 ? { options: { omitEmpty: false } } : {}),
      };
      const cond = pk(['/on === 1', '/on !== 0']);
      const reader = () =>
        rnd() < 0.5
          ? {
              ...num0,
              default: 7,
              controls: {
                active: pk([
                  leaf + ' === undefined',
                  leaf + ' !== undefined',
                  leaf + ' === 1',
                  leaf + ' === 2',
                ]),
              },
            }
          : { ...num0, controls: { derived: pk([leaf + ' + 1', leaf]) } };
      const props = {
        k: num0,
        on: num0,
        r: reader(),
        ...(rnd() < 0.6 ? { s: reader() } : {}),
      };
      const allOf = [];
      const mode = rnd();
      if (mode < 0.55)
        allOf.push({ controls: { active: cond }, properties: { l: L } });
      else if (mode < 0.75) {
        allOf.push(
          { controls: { active: cond }, properties: { l: L } },
          { controls: { active: '/on === 2' }, properties: { l: num0 } },
        );
      } else props.l = { ...L, controls: { active: cond } };
      const row = () =>
        ofObj ? pk([{ v: 1 }, { v: 2 }, {}, { v: 1, x: 1 }]) : pk([1, 2]);
      const lst = () => {
        const n = pk([0, 1, 1, 2, 2]);
        const a = Array.from({ length: n }, row);
        return deep ? [{ m: a }, ...(rnd() < 0.3 ? [{}] : [])] : a;
      };
      const doc = () => {
        const d = {};
        if (rnd() < 0.5) d.k = pk([0, 1, 2]);
        if (rnd() < 0.7) d.on = pk([0, 1, 2]);
        if (rnd() < 0.5) d.l = rnd() < 0.12 ? pk([5, null]) : lst();
        return d;
      };
      const steps = Array.from({ length: 4 }, () =>
        rnd() < 0.45
          ? { set: [['on'], pk([0, 1, 2])] }
          : rnd() < 0.7
            ? { merge: doc() }
            : rnd() < 0.5
              ? { overwrite: { ...doc(), on: pk([0, 1]) } }
              : { set: [['k'], pk([1, 2, 3])] },
      );
      const f = {
        schema: {
          type: 'object',
          properties: props,
          ...(allOf.length ? { allOf } : {}),
        },
        initial: { on: pk([0, 0, 1]), k: 1, l: lst() },
        steps,
      };
      const k = JSON.stringify(f);
      if (seen.has(k)) continue;
      seen.add(k);
      out.push({ name: 'row-readers/' + out.length, ...f });
    }
  process.stdout.write(out.map((f) => JSON.stringify(f)).join('\n') + '\n');
}
