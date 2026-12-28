/**
 * Every nesting of a list, a tuple and an object up to three deep, in three families that a single condition does not reach:
 * `two`: `/on === 1` at one level and `/two === 1` at a deeper one; `switch`: one place is one type while `/on === 1` and
 * another while `/on === 2`; `default`: the innermost field of an object has a default. Nothing is random.
 * Run: node gates.mjs > gates.forms.jsonl
 */
const number = { type: 'number' };
const when = (path, value) => ({ controls: { active: '/' + path + ' === ' + value } });
/** Say what a level holds, stated always or only by the given fragments of [condition, content]. */
function hold(kind, stated) {
  const always = stated.filter(([condition]) => !condition).map(([, inner]) => inner)[0];
  const parts = stated.filter(([condition]) => condition);
  const content = (inner) => (kind === 'O' ? { properties: { a: inner } } : { items: inner });
  return {
    type: kind === 'O' ? 'object' : 'array',
    ...(kind === 'T' && (always ?? parts[0]?.[1]) ? { prefixItems: [always ?? parts[0][1]] } : {}),
    ...(always ? content(always) : {}),
    ...(parts.length ? { allOf: parts.map(([condition, inner]) => ({ ...condition, ...content(inner) })) } : {}),
  };
}
/** Declare the levels from `at` on; `gates` maps a level (-1 is the root) to the fragments that state its content. */
function declare(levels, at, state, leaf) {
  if (at === levels.length) return leaf;
  const inner = declare(levels, at + 1, state, leaf);
  return hold(levels[at], state(at, inner));
}
function rootOf(l, stated, extra) {
  const parts = stated.filter(([condition]) => condition);
  return parts.length
    ? { type: 'object', properties: extra, allOf: parts.map(([condition, inner]) => ({ ...condition, properties: { l: inner } })) }
    : { type: 'object', properties: { ...extra, l } };
}
function fill(levels, at, wide, next, stop, other) {
  if (at === stop) return other();
  if (at === levels.length) return next();
  if (levels[at] === 'O') { const a = fill(levels, at + 1, wide, next, stop, other); return a === undefined ? {} : { a }; }
  return Array.from({ length: wide ? 2 : 1 }, () => fill(levels, at + 1, wide, next, stop, other));
}
const counter = (value) => () => value++;
const shapes = [[]];
for (const levels of shapes) if (levels.length < 3) for (const kind of 'LTO') shapes.push([...levels, kind]);
const print = (name, schema, initial, steps) => console.log(JSON.stringify({ name, schema, initial, steps }));
for (const levels of shapes.slice(1)) {
  const depth = levels.length, isList = levels[0] !== 'O', shape = levels.join('');
  const small = fill(levels, 0, false, counter(1)), large = fill(levels, 0, true, counter(11)), other = fill(levels, 0, true, counter(31));
  const rows = isList ? [{ insert: ['l', 0, other[0]] }, { remove: ['l', 0] }] : [];
  for (let outer = -1; outer < depth; outer++)
    for (let inner = outer + 1; inner < depth; inner++) {
      const state = (at, content) => [[at === outer ? when('on', 1) : at === inner ? when('two', 1) : undefined, content]];
      const l = declare(levels, 0, state, number);
      const schema = rootOf(l, state(-1, l), { on: number, two: number });
      const name = 'two/' + shape + '/' + outer + '/' + inner;
      print(name + '/in', schema, { l: small }, [{ merge: { on: 1, l: large } }, { merge: { two: 1 } }, ...rows, { merge: { on: 0, two: 0, l: other } }, { merge: { on: 1, two: 1 } }, { merge: { two: 0, l: small } }, { merge: { two: 1 } }]);
      print(name + '/out', schema, { on: 1, two: 1, l: large }, [{ merge: { on: 0, l: small } }, { merge: { on: 1, two: 0 } }, ...rows, { merge: { two: 1, l: other } }, { merge: { two: 0 } }, { merge: { on: 0, two: 1 } }, { merge: { on: 1 } }]);
    }
  for (let place = -1; place < depth; place++) {
    const next = levels[place + 1];
    const alternative = next === 'O' || next === undefined ? { type: 'array', items: number } : { type: 'object', properties: { a: number } };
    const value = (start) => (next === 'O' || next === undefined ? [start, start + 1] : { a: start });
    const state = (at, content) => (at === place ? [[when('on', 1), content], [when('on', 2), alternative]] : [[undefined, content]]);
    if (levels[place] === 'T') continue;
    const l = declare(levels, 0, state, number);
    const schema = rootOf(l, state(-1, l), { on: number });
    let start = 50; const swapped = fill(levels, 0, true, counter(70), place + 1, () => value((start += 2)));
    print('switch/' + shape + '/' + place + '/in', schema, { on: 1, l: large }, [{ merge: { on: 2 } }, { merge: { on: 1 } }, { merge: { on: 2, l: swapped } }, ...(isList && place >= 0 ? [{ insert: ['l', 0, swapped[0]] }, { remove: ['l', 1] }] : []), { merge: { on: 1 } }, { merge: { on: 1, l: other } }, { merge: { on: 0 } }, { merge: { on: 2 } }]);
    print('switch/' + shape + '/' + place + '/out', schema, { on: 2, l: swapped }, [{ merge: { on: 1 } }, { merge: { on: 2 } }, { merge: { on: 1, l: small } }, ...rows, { merge: { on: 2, l: large } }, { merge: { on: 0, l: swapped } }, { merge: { on: 1 } }]);
  }
  if (levels[depth - 1] !== 'O') continue;
  for (let gated = -1; gated < depth; gated++) {
    const state = (at, content) => [[at === gated ? when('on', 1) : undefined, content]];
    const l = declare(levels, 0, state, { ...number, default: 7 });
    const schema = rootOf(l, state(-1, l), { on: number });
    const empty = (wide) => fill(levels, 0, wide, () => undefined);
    const more = isList ? [{ insert: ['l', 0, large[0]] }, { remove: ['l', 1] }] : [];
    print('default/' + shape + '/' + gated + '/in', schema, { l: empty(false) }, [{ merge: { on: 1 } }, ...more, { merge: { on: 0 } }, { merge: { on: 1, l: empty(true) } }, { merge: { l: large } }, { merge: { on: 0, l: empty(false) } }, { merge: { on: 1 } }]);
    print('default/' + shape + '/' + gated + '/none', schema, {}, [{ merge: { on: 1 } }, { merge: { l: empty(true) } }, ...more, { merge: { on: 0 } }, { merge: { on: 1 } }]);
  }
}
