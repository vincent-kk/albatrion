import { array, flat, number, object, requireNode } from './fixtures.mjs';

const row = object({ p0: number });

/** Resolve the list and its original handles before an edit; verify their post-edit identities. */
function arrayEdit(input, path, expected, reach, edit, result, mapIndex) {
  return {
    input,
    expected,
    reach,
    prepare({ root }) {
      const list = requireNode(root, path);
      const handles = list.children.map((child) => child.node ?? child);
      return {
        run: () => edit(list),
        witness: { result, handles: true },
        observe: (returned) => ({
          result: returned,
          handles: handles.every((handle, index) => {
            const next = mapIndex(index);
            return next === null
              ? handle.isDetached === true
              : handle === root.find(path + '/' + next);
          }),
        }),
      };
    },
  };
}

/** Build the six length-scaled edits with the common row shape. */
function rows(width, operation) {
  const former = Array.from({ length: width }, (_, index) => ({ p0: index }));
  const next = { p0: width + 7 };
  const middle = Math.floor(width / 2);
  const input = {
    jsonSchema: object({ rows: array(row) }),
    defaultValue: { rows: former },
  };
  const edits = {
    push: [
      [...former, next],
      4,
      (list) => list.push(next),
      width + 1,
      (index) => index,
    ],
    pop: [
      former.slice(0, -1),
      4,
      (list) => list.pop(),
      former.at(-1),
      (index) => (index === width - 1 ? null : index),
    ],
    insert: [
      [next, ...former],
      width * 2 + 4,
      (list) => list.insert(0, next),
      width + 1,
      (index) => index + 1,
    ],
    remove: [
      former.slice(1),
      width * 2 + 2,
      (list) => list.remove(0),
      former[0],
      (index) => (index === 0 ? null : index - 1),
    ],
    update: [
      former.with(middle, next),
      4,
      (list) => list.update(middle, next),
      next,
      (index) => index,
    ],
    clear: [[], width * 2 + 2, (list) => list.clear(), undefined, () => null],
  };
  const [expected, reach, edit, result, mapIndex] = edits[operation];
  return arrayEdit(
    input,
    '/rows',
    expected.length ? { rows: expected } : {},
    reach,
    edit,
    result,
    mapIndex,
  );
}

/** Fixed and variable reach array edits from the speed catalog. */
export const arrayScenarios = {
  'array-front-insert'(width) {
    const list = Array.from({ length: 16 }, (_, index) => index);
    const input = flat(width, { list: array(number) }, { list });
    return arrayEdit(
      input,
      '/list',
      { ...input.defaultValue, list: [-1, ...list] },
      19,
      (node) => node.insert(0, -1),
      17,
      (index) => index + 1,
    );
  },
  'array-push': (width) => rows(width, 'push'),
  'array-pop': (width) => rows(width, 'pop'),
  'array-insert': (width) => rows(width, 'insert'),
  'array-remove': (width) => rows(width, 'remove'),
  'array-update': (width) => rows(width, 'update'),
  'array-clear': (width) => rows(width, 'clear'),
};
