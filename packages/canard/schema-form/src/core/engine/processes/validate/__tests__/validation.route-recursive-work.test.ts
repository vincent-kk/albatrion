import { expect, it } from 'vitest';

import {
  dispatchPush,
  dispatchSetValue,
} from '@/schema-form/core/engine/processes/dispatch';

import { readFieldNodeErrors } from '../utils/read/readFieldNodeErrors';
import { routeValidationIssues } from '../utils/route/routeValidationIssues';
import { createRoutingTree } from './fixtures/createRoutingTree';
import { schema } from './fixtures/validation.route-recursive-work.setup';

it.each(['outer-first', 'inner-first'] as const)(
  'routes each live declaration to its own branch after kind writes and a push with %s errors',
  (order) => {
    let value: unknown;
    for (let index = 4; index >= 0; index--)
      value = {
        kind: index % 2 ? 'y' : 'x',
        value: 'a',
        children: value ? [value] : [],
      };
    const root = createRoutingTree({
      jsonSchema: schema,
      defaultValue: [value],
    });
    const find = (path: string) => {
      let node: typeof root | undefined = root;
      for (const name of path.split('/').slice(1))
        node = node?.__childrenByName__?.[name];
      if (!node) throw new Error(`absent ${path}`);
      return node;
    };
    dispatchSetValue(find('/0/children/0/kind'), 'x');
    dispatchSetValue(find('/0/children/0/children/0/kind'), 'y');
    dispatchPush(find('/0/children/0/children'), {
      kind: 'y',
      value: 'a',
      children: [],
    });
    const nodes = [];
    const pending = [root];
    while (pending.length) {
      const node = pending.pop()!;
      nodes.push(node);
      pending.push(...(node.children ?? []));
    }
    const fields = nodes.filter((node) => node.name === 'value');
    const issues = fields.flatMap((node) =>
      [0, 1].map((branch) => ({
        dataPath: node.path,
        schemaPath: `#/$defs/item/oneOf/${branch}/properties/value/minLength`,
      })),
    );
    issues.sort((left, right) =>
      order === 'outer-first'
        ? left.dataPath.length - right.dataPath.length
        : right.dataPath.length - left.dataPath.length,
    );
    routeValidationIssues([root], issues);
    for (const field of fields) {
      const kind = field.__parent__!.__childrenByName__!.kind.__value__;
      const branch = kind === 'x' ? 0 : 1;
      expect(
        readFieldNodeErrors(field).map((issue) => issue.schemaPath),
      ).toEqual([`#/$defs/item/oneOf/${branch}/properties/value/minLength`]);
    }
  },
);
