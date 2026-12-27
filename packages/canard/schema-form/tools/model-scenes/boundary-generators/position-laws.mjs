/**
 * Print the forms drawn for the origin `position-laws`, one JSON form per line, without the model's answers:
 * `node tools/model-scenes/boundary-generators/position-laws.mjs`. Each form aims at one, two or more rules of a position read,
 * which its name lists. `boundary-answers.jsonl` holds all but four, whose schema the interpreter refuses.
 */
import {
  array,
  derive,
  flag,
  form,
  fragment,
  guard,
  number,
  object,
  options,
  rules,
  set,
  text,
} from './position-catalog.mjs';

const names = new Set();
function add(tags, description, scene) {
  const name =
    'position-laws/' +
    tags
      .split('')
      .map((key) => key + '-' + rules[key])
      .join('+') +
    '/' +
    description;
  if (names.has(name)) throw Error('duplicate ' + name);
  names.add(name);
  console.log(JSON.stringify({ name, ...scene }));
}
const marked = { ...number, default: 5 };
const cell = object({ value: number });
const nullable = { ...cell, type: ['object', 'null'] };
const on = '/switch === 1';
const toggle = [set('switch', 1), set('switch', 0), set('switch', 1)];

const trim = options(true);
const turn = fragment;
const slots = (index, value, count = index + 1) =>
  Array.from({ length: count }, (_, slot) =>
    slot === index ? value : { value: slot + 3 },
  );
const message = (test, field = number) => ({
  allOf: [turn(test, { ticket: field })],
});
const asRow = (value) => ({ value });
const moves = (index, mode, value) =>
  [
    { insert: ['line', index, value] },
    { remove: ['line', index] },
    { push: ['line', value] },
  ][mode];

for (let index = 0; index < 3; index++)
  for (let mode = 0; mode < 3; mode++) {
    const at = '/line/' + index;
    const path = at + '/value';
    const suffix = 'at-' + index + '-' + ['insert', 'remove', 'push'][mode];
    const supply = 'at-' + index + '-' + ['set', 'merge', 'overwrite'][mode];
    const tag = 'at-' + index + '-case-' + mode;
    const input = (value, tail = 0) => slots(index, value, index + tail + 1);
    const target = input({ value: 1 }, 1);
    const isOne = path + ' === 1';
    const member = '(' + at + ').value === 1';
    const equal = '(' + at + ').value === undefined';
    const gone = at + ' === undefined';
    const initial = mode === 2 ? target.slice(0, index) : target;
    const move = (value) => moves(index, mode, value);

    const rowMark = (active) => object({ value: number, stamp: flag(active) });
    const shift = (value, alternative = { value: 2 }) => {
      const before =
        mode === 1
          ? input(alternative, 1)
          : mode === 2
            ? target.slice(0, index)
            : input(alternative);
      if (mode === 1) before[index + 1] = value;
      return { before, edit: move(value) };
    };
    const test = [isOne, member, 'typeof ' + path + " === 'number'"][mode];
    const edits = [
      set(['line', index, 'value'], 1),
      set(['line', index, 'value'], 2),
    ];

    const signal = { value: 1, secret: { code: 2 } };
    const letter = asRow('1');

    const varying = [null, {}, 'bad'][mode];
    const supplied = shift(letter);
    const getValue = derive(path + ' + 2');
    const layer = object({ value: number, inside: flag(member) });
    const checkKey = at + '/secret/code === 2';
    const data = { line: input(signal), switch: 1 };

    // A. Anchor the same lookup at the use, the row, the list, and an outer row.
    add(
      'AS',
      'first-member-claims-input-' + supply,
      form(
        { line: array(cell), switch: number },
        { line: input(null), switch: 0 },
        [
          {
            ...(mode === 0
              ? { merge: { line: input(letter), ticket: 19 } }
              : mode === 1
                ? { overwrite: { line: input(letter), ticket: 19 } }
                : { merge: { line: input(asRow(true)), ticket: 19 } }),
          },
          set('line', input(asRow(2))),
          set('line', input(letter)),
        ],
        message([member, isOne, 'typeof ' + path + " === 'number'"][mode]),
      ),
    );
    const nestedReader = [
      isOne,
      '../../../../' + index + '/value === 1',
      '../../../../../line/' + index + '/value === 1',
    ][mode];
    add(
      'AL',
      'read-outer-row-from-nested-item-' + tag,
      form(
        {
          line: array(
            object({
              value: number,
              children: array(object({ seen: flag(nestedReader) })),
            }),
          ),
        },
        {
          line: input({ value: 1, children: [{}] }, 1).map((row) => ({
            ...row,
            children: [{}],
          })),
        },
        edits,
      ),
    );
    add(
      'AD',
      'reference-or-owner-relative-' + tag,
      form(
        {
          line: array(
            [
              {
                ...object({ value: number, stamp: number }),
                controls: {
                  fields: {
                    stamp: {
                      active: '../' + index + '/value === 1',
                      default: 4,
                    },
                  },
                },
              },
              { $ref: '#/$defs/record' },
              object({
                value: number,
                stamp: flag('../../' + index + '/value === 1'),
              }),
            ][mode],
          ),
          seen: flag(member),
        },
        { line: input(letter, 1) },
        edits,
        mode === 1
          ? { $defs: { record: rowMark('../../' + index + '/value === 1') } }
          : {},
      ),
    );
    add(
      'AM',
      'relative-follows-row-absolute-stays-' + suffix,
      form(
        {
          line: array(
            object({
              value: number,
              own: flag('../value === 1'),
              pinned: flag('../../' + index + '/value === 1'),
            }),
          ),
        },
        { line: initial },
        [
          move(asRow(2)),
          { insert: ['line', 0, asRow(1)] },
          { remove: ['line', 0] },
        ],
      ),
    );
    add(
      'AO',
      'extra-under-declared-free-terminal-' + tag,
      form(
        {
          line: [
            array(cell),
            array(null, {
              prefixItems: Array.from({ length: index + 1 }, () => cell),
            }),
            array(cell, { options: { terminal: true } }),
          ][mode],
          seen: flag(checkKey),
          byMember: flag('(' + at + '/secret).code === 2'),
        },
        data,
        [
          { insert: ['line', 0, {}] },
          { remove: ['line', 0] },
          set('line', input({ secret: null })),
        ],
      ),
    );
    add(
      'AE',
      'absent-receiver-versus-absent-member-' + tag,
      form(
        {
          line: array(nullable),
          missing: flag(equal),
          direct: flag(path + ' === undefined'),
          occupied: flag(at + ' !== undefined'),
        },
        { line: input(varying) },
        [
          set('line', input({})),
          set('line', input(null)),
          set('line', target.slice(0, index)),
          { push: ['line'] },
        ],
      ),
    );
    add(
      'AT',
      'read-trimmed-end-from-inside-' + tag,
      form(
        {
          line: array(
            object({ value: number, stamp: flag('(/line).length > ' + index) }),
            options(true, mode === 2),
          ),
          edge: flag(gone),
          last: flag('(/line).length === ' + index),
        },
        { line: input([{}, null, { value: '' }][mode]) },
        [set('line', input(asRow(1))), set('line', input({}))],
      ),
    );
    add(
      'AW',
      'compute-from-position-and-compare-member-' + tag,
      form(
        {
          line: array(
            object({
              value: derive('../seed + 1'),
              seed: number,
              found: flag(test),
            }),
          ),
          copy: getValue,
          seen: flag(test),
        },
        { line: input({ seed: 0 }) },
        [set(['line', index, 'seed'], 2), set(['line', index, 'seed'], 0)],
      ),
    );
    add(
      'AF',
      'self-test-missing-null-or-proper-receiver-' + tag,
      form(
        {
          line: array(
            object({
              value: number,
              echo: flag(
                '/arm === 1 && ' +
                  [
                    at + '/echo === undefined',
                    '(' + at + ').echo !== 7',
                    'typeof ' + at + "/echo === 'undefined'",
                  ][mode],
              ),
            }),
          ),
          arm: number,
        },
        { arm: 0, line: input(asRow(1)) },
        [set('arm', 1), ...edits, set('arm', 0)],
      ),
    );

    // S. A ticket in a conditional fragment records whether the first guard retained its supply.
    const tick = message(isOne);
    const first =
      mode === 0
        ? { merge: { line: input(letter), ticket: 22 } }
        : mode === 1
          ? { overwrite: { line: input(letter), ticket: 22 } }
          : { merge: { line: input(asRow(true)), ticket: 22, switch: 1 } };
    add(
      'SL',
      'supply-into-unopened-parent-' + tag,
      form(
        { line: array(nullable), seen: flag(member) },
        { line: input(null) },
        [first, set('line', input(null)), set('line', input(letter))],
        tick,
      ),
    );
    add(
      'SD',
      'old-type-reads-first-' + tag,
      form(
        {
          switch: number,
          line: array(
            object({ value: { type: ['number', 'string', 'boolean'] } }),
          ),
        },
        { switch: 0, line: input({}) },
        [
          {
            merge: {
              switch: 1,
              line: input(asRow(['1', true, 1][mode])),
              ticket: 30,
            },
          },
          set('switch', 0),
          set('switch', 1),
        ],
        {
          allOf: [
            turn('/switch === 0', {
              line: array(object({ value: [number, number, text][mode] })),
            }),
            turn(on, {
              line: array(object({ value: [text, text, number][mode] })),
            }),
            turn(mode === 2 ? path + " === '1'" : isOne, { ticket: number }),
          ],
        },
      ),
    );
    add(
      'SM',
      'first-typed-shift-across-prefix-' + suffix,
      form(
        {
          line: array(cell, {
            prefixItems: Array.from({ length: index + 1 }, () =>
              object({ value: text }),
            ),
          }),
          seen: flag(path + " === '1'"),
        },
        { line: supplied.before, ticket: 25 },
        [
          supplied.edit,
          { insert: ['line', 0, letter] },
          { remove: ['line', 0] },
        ],
        message(path + " === '1'"),
      ),
    );
    add(
      'SO',
      'reserved-child-or-extra-claims-ticket-' + tag,
      form(
        {
          line: array(
            [
              object({ value: guard(on) }),
              object({}, { allOf: [turn(on, { value: number })] }),
              guard(on, cell),
            ][mode],
          ),
          switch: number,
        },
        { switch: 0, line: input({}) },
        [
          { merge: { switch: 1, line: input(asRow(1)), ticket: 35 } },
          set('switch', 0),
          set('switch', 1),
        ],
        message(member),
      ),
    );
    add(
      'SE',
      'entry-after-first-evaluation-' + suffix,
      form(
        {
          line: array(object({ value: { ...number, default: 1 } })),
          seen: flag(isOne),
        },
        { line: initial, ticket: 15 },
        [
          move({}),
          { merge: { line: input({}), ticket: 31 } },
          set('line', input(asRow(2))),
          set('line', input({})),
        ],
        tick,
      ),
    );
    add(
      'ST',
      'first-read-applies-output-before-claim-' + tag,
      form(
        {
          line: array(
            object(
              { value: { ...text, options: { omitEmpty: mode !== 1 } } },
              { options: { omitEmpty: mode === 0 } },
            ),
            options(mode === 2),
          ),
          seen: flag(gone),
        },
        { line: input(null) },
        [
          { merge: { line: input(asRow('')), ticket: 12 } },
          set('line', input(asRow('x'))),
          set('line', input(asRow(''))),
        ],
        message(gone),
      ),
    );
    add(
      'SW',
      'formula-late-claim-' + tag,
      form(
        {
          line: array(object({ value: derive('/source + ' + mode) })),
          source: number,
          copy: getValue,
        },
        { line: [], source: 8 },
        [
          { merge: { line: input({}), source: 1, ticket: 21 } },
          set('source', 2),
          set('source', 1),
        ],
        message(path + ' === ' + (mode + 1)),
      ),
    );
    add(
      'SF',
      'three-stages-from-fresh-row-' + tag,
      form(
        {
          line: array(
            object({
              value: { ...number, default: 1 },
              first: flag(test, 2),
              second: flag(at + '/first === 2', 3),
              third: flag(at + '/second === 3', 4),
            }),
          ),
          final: flag(at + '/third === 4'),
        },
        { line: [] },
        [
          { merge: { line: input({}), ticket: 26 } },
          set('line', []),
          set('line', input({})),
        ],
        message(at + '/second === 3'),
      ),
    );

    // L. Change which child edges exist, including under an allowed non-object.
    add(
      'LD',
      'joint-votes-and-guard-' + tag,
      form(
        {
          line: array(object({ value: number, stamp: flag(isOne) })),
          switch: number,
          seen: flag(member),
        },
        data,
        toggle,
        {
          allOf: [
            turn(on, {
              line: array(
                [
                  object({ value: text }),
                  guard('/switch === 0', cell),
                  { type: 'number' },
                ][mode],
              ),
            }),
          ],
        },
      ),
    );
    add(
      'LM',
      'nullable-shift-exposes-child-' + suffix,
      form(
        {
          line: array({ ...layer, type: ['object', 'null'] }),
          seen: flag(equal),
        },
        { line: initial },
        [move(null), { insert: ['line', 0, null] }, { remove: ['line', 0] }],
      ),
    );
    add(
      'LO',
      'freeze-return-or-hold-by-other-kind-' + tag,
      form(
        {
          line: [
            guard(on, array(cell)),
            array(guard(on, cell)),
            array(object({ value: guard(on) })),
          ][mode],
          switch: number,
          seen: flag(member),
          extra: flag(checkKey),
        },
        data,
        [
          set('switch', 0),
          { merge: { line: input(asRow(8)) } },
          set('switch', 1),
          set('switch', 0),
          set('switch', 1),
        ],
      ),
    );
    add(
      'LE',
      'opening-nested-child-' + tag,
      form(
        {
          line: array(
            object({
              box: guard(
                on,
                object(
                  { key: marked },
                  { type: mode === 0 ? ['object', 'null'] : 'object' },
                ),
              ),
            }),
          ),
          switch: number,
          seen: flag(at + '/box/key === 5'),
        },
        { line: input({ box: [null, 8, {}][mode] }), switch: 0 },
        toggle,
      ),
    );
    add(
      'LT',
      'trim-does-not-close-fields-' + tag,
      form(
        {
          line: array(
            object({ value: guard(on), stamp: flag(isOne) }),
            options(true, mode === 2),
          ),
          switch: number,
          tail: flag('(/line).length > ' + index),
        },
        { line: input(asRow(1)).concat(Array(mode).fill({})), switch: 1 },
        [set('switch', 0), set('switch', 1), set(['line', index, 'value'], 3)],
      ),
    );
    add(
      'LW',
      'formula-switches-active-child-' + tag,
      form(
        {
          line: array(
            object({
              value: guard('/switch === ' + (mode + 1)),
              stamp: flag(isOne),
              amount: derive('../value + 2'),
            }),
          ),
          switch: derive('/source + ' + mode),
          source: number,
          seen: flag(at + '/amount === 3'),
        },
        { line: input(asRow(1)), source: 0 },
        [set('source', 1), set('source', 2), set('source', 0)],
      ),
    );
    add(
      'LF',
      'return-path-through-child-' + tag,
      form(
        {
          line: array(object({ value: guard(on), stamp: flag(test) })),
          switch: number,
          relay: flag(at + '/stamp === 7', 1),
          result: flag('/relay === 1'),
        },
        { line: input(asRow(1)), switch: 0 },
        toggle,
      ),
    );

    // D. Each contributing declaration chooses prefix or tail independently.
    const typed = array(object({ value: number }), {
      prefixItems: Array.from({ length: index + 1 }, () =>
        object({ value: text }),
      ),
    });
    add(
      'DM',
      'converted-row-crosses-tuple-tail-' + suffix,
      form(
        {
          line: typed,
          check: flag(path + " === '1'"),
          after: flag('/line/' + (index + 1) + '/value === 1'),
        },
        { line: supplied.before },
        [
          supplied.edit,
          { insert: ['line', 0, letter] },
          { remove: ['line', 0] },
        ],
      ),
    );
    add(
      'DO',
      'declaration-claims-opaque-slot-' + tag,
      form(
        {
          line: array(
            null,
            index
              ? { prefixItems: Array.from({ length: index }, () => cell) }
              : {},
          ),
          switch: number,
          check: flag(test),
          raw: flag(path + " === '1'"),
        },
        { line: input(letter), switch: 0 },
        toggle,
        {
          allOf: [
            turn(on, {
              line: array(
                [cell, object({ value: text }), object({ value: marked })][
                  mode
                ],
              ),
            }),
          ],
        },
      ),
    );
    add(
      'DE',
      'last-default-between-providers-' + tag,
      form(
        {
          line: array(object({ value: { ...number, default: 1 } })),
          switch: number,
          seen: flag(path + ' === 5'),
        },
        { line: [], switch: 1 },
        [
          set('line', input({})),
          set('switch', 0),
          set('line', input({})),
          set('switch', 1),
        ],
        {
          allOf: [
            turn(on, {
              line: array(
                object({
                  value: [
                    marked,
                    { ...number, controls: { default: 5 } },
                    { $ref: '#/$defs/fallback' },
                  ][mode],
                }),
              ),
            }),
          ],
          ...(mode === 2 && { $defs: { fallback: marked } }),
        },
      ),
    );
    add(
      'DT',
      'last-trim-same-storage-' + tag,
      form(
        {
          line: array(object({ value: text }), options(false)),
          switch: number,
          seen: flag('(/line).length > ' + index),
          occupied: flag(at + ' !== undefined'),
        },
        { line: input(asRow('')), switch: 0 },
        toggle,
        {
          allOf: [
            turn(on, {
              line: array(
                object(
                  { value: { ...text, options: { omitEmpty: mode !== 2 } } },
                  { options: { omitEmpty: mode === 1 } },
                ),
                options(true, mode === 2),
              ),
            }),
          ],
        },
      ),
    );
    add(
      'DW',
      'provider-change-same-operand-' + tag,
      form(
        {
          line: array(object({ value: derive('/source + 1') })),
          source: number,
          switch: number,
          seen: flag(path + ' === ' + (4 + mode)),
        },
        { line: input({}), switch: 0, source: 2 },
        toggle,
        {
          allOf: [
            turn(on, {
              line: array(object({ value: derive('/source + ' + (2 + mode)) })),
            }),
          ],
        },
      ),
    );
    add(
      'DF',
      'conflict-reverses-selection-' + tag,
      form(
        { line: array(cell), arm: number, seen: flag(test) },
        { line: input(asRow(1)), arm: 0 },
        [set('arm', 1), set('line', input(asRow(2))), set('arm', 0)],
        {
          allOf: [
            turn('/arm === 1 && ' + test, {
              line: array(object({ value: text })),
            }),
          ],
        },
      ),
    );

    // M. Test origin and absolute index together on the command that changes the order.
    add(
      'MO',
      'move-private-child-past-last-declaration-' + suffix,
      form(
        {
          line: array(null, {
            prefixItems: Array.from({ length: index + 1 }, () =>
              object({ value: guard(on) }),
            ),
          }),
          switch: number,
          seen: flag(test),
          extra: flag(checkKey),
        },
        {
          line: initial.map((row) => ({ ...row, secret: { code: 2 } })),
          switch: 0,
        },
        [
          move(signal),
          { insert: ['line', 0, {}] },
          set('switch', 1),
          { remove: ['line', 0] },
        ],
      ),
    );
    const fallback = [
      object({}),
      array(number),
      { type: ['object', 'null'], properties: { value: marked } },
    ][mode];
    add(
      'ME',
      'unsupplied-insert-versus-null-and-delete-' + tag,
      form(
        {
          line: array(fallback),
          seen: flag(gone),
          isNull: flag(at + ' === null'),
        },
        { line: Array(index).fill(null) },
        [
          { push: ['line'] },
          { delete: [['line', index]] },
          { insert: ['line', index, null] },
          { remove: ['line', index] },
          { push: ['line'] },
        ],
      ),
    );
    add(
      'MT',
      'push-after-stored-tail-' + suffix,
      form(
        {
          line: array(nullable, trim),
          end: flag('(/line).length > ' + index),
          present: flag(at + ' === null'),
        },
        { line: initial.concat([null, {}]) },
        [
          move(null),
          { push: ['line', asRow(1)] },
          { pop: ['line'] },
          { clear: ['line'] },
        ],
      ),
    );
    add(
      'MW',
      'formula-history-crosses-position-' + suffix,
      form(
        {
          line: array(
            object({
              value: number,
              here: derive('../value + 1'),
              base: derive(path + ' + 1'),
              watch: flag(isOne),
            }),
          ),
          copy: getValue,
        },
        { line: initial.map((row) => ({ ...row, base: 23, here: 24 })) },
        [
          move(asRow(2)),
          { insert: ['line', 0, asRow(1)] },
          set('line', target),
        ],
      ),
    );
    add(
      'MF',
      'movement-starts-cycle-then-recovers-' + suffix,
      form(
        {
          line: array(
            object({
              value: number,
              spin: flag(isOne + ' && ' + at + '/spin === undefined'),
            }),
          ),
          seen: flag(test),
        },
        { line: shift(asRow(1)).before },
        [
          shift(asRow(1)).edit,
          set('line', input(asRow(3))),
          { push: ['line', {}] },
        ],
      ),
    );

    // O. Distinguish extra data from the storage private to an inactive declaration.
    add(
      'OE',
      'hidden-replacement-and-entry-' + tag,
      form(
        {
          line: guard(on, array(object({ value: marked }))),
          switch: number,
          seen: flag(path + ' === 5'),
          raw: flag(member),
        },
        { switch: 1, line: input(asRow(1)) },
        [
          mode === 0
            ? { merge: { switch: 0, line: input({}) } }
            : set('switch', 0),
          mode === 1
            ? { overwrite: { switch: 0, line: input({}) } }
            : { merge: { line: input(asRow(2)) } },
          set('switch', 1),
          set('switch', 0),
          set('switch', 1),
        ],
      ),
    );
    add(
      'OT',
      'last-opaque-value-resists-trim-' + tag,
      form(
        {
          line: array(object({ value: guard(on) }), trim),
          switch: number,
          seen: flag('(/line).length > ' + index),
          raw: flag(checkKey),
        },
        {
          switch: 1,
          line: input({ value: 1, secret: [{ code: 2 }, {}, ''][mode] }),
        },
        [set('switch', 0), set('line', input({})), set('switch', 1)],
      ),
    );
    add(
      'OW',
      'compute-from-extra-without-a-field-' + tag,
      form(
        {
          line: [
            array(cell),
            array(
              null,
              index
                ? { prefixItems: Array.from({ length: index }, () => cell) }
                : {},
            ),
            array(cell, { options: { terminal: true } }),
          ][mode],
          amount: derive(at + '/secret/code + 1'),
          seen: flag(checkKey),
          same: flag('/amount === 3'),
        },
        { line: input(signal) },
        [
          set('line', input({ secret: { code: 4 } })),
          set('line', input({})),
          set('line', input(signal)),
        ],
      ),
    );
    add(
      'OF',
      'claim-extra-breaks-first-guard-' + tag,
      form(
        {
          line: array(object({ value: number })),
          switch: number,
          opaque: flag(checkKey),
          seen: flag(at + '/claimed === 4'),
        },
        { line: input(signal), switch: 0 },
        toggle,
        {
          allOf: [
            turn(on + ' && ' + checkKey, {
              line: array(
                object({
                  secret: object({ code: [number, text, marked][mode] }),
                  claimed: { ...number, default: 4 },
                }),
              ),
            }),
          ],
        },
      ),
    );

    // E. Entry and continuing edits have distinct defaults and write protection.
    add(
      'ET',
      'default-before-field-omission-' + tag,
      form(
        {
          line: array(
            object({
              value: {
                ...text,
                default: 'kept',
                options: { omitEmpty: mode !== 2 },
              },
            }),
            options(mode !== 1),
          ),
          seen: flag(gone),
          filled: flag(path + " === 'kept'"),
        },
        { line: input(asRow('')) },
        [
          { delete: [['line', index, 'value']] },
          set('line', input({})),
          set('line', input(asRow(''))),
        ],
      ),
    );
    add(
      'EW',
      'arrival-versus-derived-request-' + tag,
      form(
        {
          line: array(
            object({
              value: {
                ...derive('/source + 1'),
                ...(mode === 0 && { default: 1 }),
              },
              seen: flag(member),
            }),
          ),
          source: number,
          copy: getValue,
        },
        { line: [], source: 3 },
        [
          { merge: { source: 4, line: input([{}, asRow(1), {}][mode]) } },
          set('source', 5),
          set('source', 0),
        ],
      ),
    );
    add(
      'EF',
      'self-entry-latched-by-default-' + tag,
      form(
        {
          line: array(
            object({
              value: flag(on, 1),
              stamp: flag(test),
              next: flag(at + '/stamp === 7', 4),
            }),
          ),
          switch: number,
          seen: flag(at + '/next === 4'),
        },
        { line: input({}), switch: 0 },
        [
          set('switch', 1),
          { delete: [['line', index, 'value']] },
          set('switch', 0),
          set('switch', 1),
        ],
      ),
    );

    // T. A disappearing suffix changes the next guard, without changing stored extent.
    add(
      'TW',
      'calculation-extends-published-length-' + tag,
      form(
        {
          line: array(object({ value: derive('/source + ' + mode) }), trim),
          source: number,
          seen: flag('(/line).length > ' + index),
          edge: flag(gone),
        },
        { line: input({}) },
        [set('source', 1), { delete: ['source'] }, set('line', input({}))],
      ),
    );
    add(
      'TF',
      'length-alternates-with-empty-row-' + tag,
      form(
        {
          line: array(
            object({
              value: flag('/arm === 1 && (/line).length === ' + index, 1),
            }),
            trim,
          ),
          arm: number,
          empty: flag(gone),
        },
        {
          arm: 0,
          line: [
            ...Array.from({ length: index }, (_, slot) => ({ anchor: slot })),
            [{}, null, asRow(null)][mode],
          ],
        },
        [set('arm', 1), set('line', input(asRow(2))), set('arm', 0)],
      ),
    );
    add(
      'WF',
      'calculated-chain-three-positions-' + tag,
      form(
        {
          line: array(
            object({
              source: number,
              value: derive('../source + 1'),
              stage: flag(isOne, 2),
              relay: flag('/line/' + ((index + 1) % 3) + '/stage === 2', 3),
            }),
          ),
          sum: derive('/line/' + ((index + 2) % 3) + '/relay + ' + mode),
          seen: flag('/sum === ' + (3 + mode)),
        },
        { line: slots(index, { source: 0 }, 3) },
        [set(['line', index, 'source'], 3), set(['line', index, 'source'], 0)],
      ),
    );
  }

// Independently address the two sides of each boundary with short replays.
add(
  'A',
  'past-end-versus-null-vacancy',
  form(
    {
      line: array(nullable),
      none: flag('/line/1 === undefined'),
      nil: flag('/line/1 === null'),
      member: flag('(/line/1).value !== 9'),
    },
    { line: [{}] },
    [
      { push: ['line', null] },
      { delete: [['line', 1]] },
      { pop: ['line'] },
      { push: ['line', {}] },
    ],
  ),
);
add(
  'S',
  'same-step-no-early-guard-default',
  form(
    { line: array(object({ value: marked })) },
    { line: [] },
    [
      { merge: { line: [{}], ticket: 77 } },
      set('line', []),
      { merge: { line: [asRow(5)], ticket: 66 } },
    ],
    message('/line/0/value === 5'),
  ),
);
add(
  'L',
  'missing-and-null-parent',
  form(
    { line: array(nullable), seen: flag('(/line/0).value === undefined') },
    { line: [null] },
    [{ delete: [['line', 0]] }, set('line', [{}]), set('line', [null])],
  ),
);
add(
  'D',
  'overlap-two-prefixes-one-tail',
  form(
    {
      line: array(number, { prefixItems: [text] }),
      seen: flag('/line/1 === 1'),
    },
    { line: ['1', '1', '1'] },
    [{ remove: ['line', 0] }, { push: ['line', '1'] }],
    {
      allOf: [
        { properties: { line: array(number, { prefixItems: [text, text] }) } },
      ],
    },
  ),
);
add(
  'M',
  'before-at-after-both-directions',
  form(
    { line: array(rowWithReader()), seen: flag('/line/1/value === 1') },
    { line: [asRow(3), asRow(1), asRow(4)] },
    [2, 1, 0].flatMap((position) => [
      { insert: ['line', position, asRow(2)] },
      { remove: ['line', position] },
    ]),
  ),
);
function rowWithReader() {
  return object({ value: number, mark: flag('/line/1/value === 1') });
}
add(
  'O',
  'extra-disappears-when-claimed',
  form(
    { line: array(cell), switch: number, seen: flag('/line/0/secret === 6') },
    { line: [{ secret: 6 }], switch: 0 },
    toggle,
    { allOf: [turn(on, { line: array(object({ secret: number })) })] },
  ),
);
add(
  'E',
  'new-row-no-input-explicit-null',
  form(
    { line: array(cell), seen: flag('/line/0 !== undefined') },
    { line: [] },
    [
      { push: ['line'] },
      { pop: ['line'] },
      { push: ['line', null] },
      { delete: [['line', 0]] },
    ],
  ),
);
add(
  'T',
  'all-empty-kinds-plus-interior',
  form(
    {
      line: array(null, {
        ...trim,
        options: { ...trim.options, terminal: true },
      }),
      seen: flag('(/line).length === 2'),
    },
    { line: [null, 0, null, '', {}, []] },
    [set('line', [false, null, '', {}, []]), set('line', [null, '', {}, []])],
  ),
);
add('W', 'inject-after-derived-reaches-guard', {
  ...form(
    {
      line: array(cell),
      source: number,
      seen: flag('/line/0/value === 8'),
      total: derive('/line/0/value + 1'),
    },
    { source: 1, line: [{}] },
    [set('source', 2), set('source', 3)],
  ),
  inject: {
    '#/properties/source': [
      { when: 2, write: { '/line/0/value': 8 } },
      { write: { '/line/0/value': { add: 1 } } },
    ],
  },
});
add(
  'F',
  'initial-two-cycle-no-successor',
  form(
    { line: array(object({ spin: flag('/line/0/spin === undefined') })) },
    { line: [{}] },
    [],
  ),
);

// Different declaration sites form a four-position dependency, not four reads of the same row.
for (const direction of ['forward', 'reverse'])
  for (const readAs of ['property', 'path', 'row']) {
    const order = direction === 'forward' ? [0, 1, 2, 3] : [3, 2, 1, 0];
    const previous = (slot) => order[order.indexOf(slot) - 1];
    const test = (slot) =>
      readAs === 'path'
        ? '/line/' + slot + '/token === 1'
        : readAs === 'property'
          ? '(/line/' + slot + ').token === 1'
          : '/line/' + slot + ' !== undefined';
    const items = order.map((_, slot) => {
      const active = slot === order[0] ? on : test(previous(slot));
      return readAs === 'row'
        ? guard(active, object({ token: { ...number, default: 1 } }))
        : object({ token: flag(active, 1) });
    });
    const sequence = array(null, { prefixItems: items });
    add(
      'ALF',
      direction + '-four-different-positions-' + readAs,
      form(
        { switch: number, line: sequence, out: flag(test(order.at(-1))) },
        { switch: 0, line: [{}, {}, {}, {}] },
        [...toggle, { remove: ['line', 1] }, { insert: ['line', 1, {}] }],
      ),
    );
    add(
      'ALWF',
      direction + '-four-positions-calculated-feedback-' + readAs,
      form(
        {
          switch: derive('/source + 1'),
          source: number,
          line: sequence,
          out: flag(test(order.at(-1))),
        },
        { source: 1, line: [{}, {}, {}, {}] },
        [set('source', 0), set('source', 1), set('source', 0)],
      ),
    );
  }
for (const index of [0, 1, 2])
  for (const kind of ['null', 'text', 'number']) {
    const at = '/line/' + index;
    const other = { null: null, text: 'held', number: 4 }[kind];
    const entry = {
      type: ['array', kind === 'text' ? 'string' : kind],
      items: object({ value: number, inside: flag(at + '/value === 1') }),
    };
    add(
      'ALMO',
      'list-held-by-' + kind + '-at-' + index,
      form(
        {
          line: entry,
          seen: flag('(' + at + ').value === 1'),
          absent: flag(at + ' === undefined'),
        },
        { line: slots(index, asRow(1)) },
        [
          set('line', other),
          { merge: { line: slots(index, asRow(2)) } },
          set('line', other),
          set('line', slots(index, asRow(1))),
        ],
      ),
    );
    const inner = object({
      value: number,
      mirror: flag('/line/' + index + "/inner/0/value === '1'"),
      owner: flag('../../../outer === 9'),
    });
    const parent = object({
      outer: number,
      inner: array(inner, {
        ...trim,
        prefixItems: [
          object({ value: text, owner: flag('../../../outer === 9') }),
        ],
      }),
    });
    const selected = { outer: 9, inner: [asRow(1), asRow(2), {}] };
    add(
      'ADMOT',
      'inner-then-outer-motion-' + kind + '-at-' + index,
      form(
        {
          line: array(parent),
          seen: flag('(' + at + '/inner/1).value === 1'),
          past: flag(at + '/inner/2 === undefined'),
        },
        { line: slots(index, selected) },
        [
          { insert: [['line', index, 'inner'], 0, other] },
          { insert: ['line', 0, { outer: 1, inner: [{}] }] },
          { remove: [['line', index + 1, 'inner'], 0] },
          { remove: ['line', 0] },
        ],
      ),
    );
    add(
      'SMOT',
      'move-terminal-opaque-reserved-' + kind + '-at-' + index,
      form(
        {
          line: array(null, {
            prefixItems: [
              ...Array(index).fill(cell),
              { ...cell, options: { terminal: true } },
            ],
          }),
          seen: flag(at + '/value === 1'),
          past: flag('/line/' + (index + 1) + '/value === 1'),
        },
        { line: slots(index, { value: '1', extra: other }).concat([asRow(1)]) },
        [
          { remove: ['line', 0] },
          { insert: ['line', 0, { value: other }] },
          { remove: ['line', 0] },
        ],
      ),
    );
  }
