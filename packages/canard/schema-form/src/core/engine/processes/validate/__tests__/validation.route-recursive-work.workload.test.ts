import { expect, it, vi } from 'vitest';

import * as pointer from '@/schema-form/helpers/jsonPointer';

import { readFieldNodeErrors } from '../utils/read/readFieldNodeErrors';
import { routeValidationIssues } from '../utils/route/routeValidationIssues';
import { createRoutingTree } from './fixtures/createRoutingTree';
import { schema } from './fixtures/validation.route-recursive-work.setup';

it.each(['outer-first', 'inner-first'] as const)(
  'reads each live declaration at most once with %s errors',
  (order) => {
    let value: unknown;
    for (let index = 15; index >= 0; index--)
      value = {
        kind: index % 2 ? 'y' : 'x',
        value: 'a',
        children: value ? [value] : [],
      };
    const root = createRoutingTree({
      jsonSchema: schema,
      defaultValue: [value],
    });
    const nodes = [];
    const pending = [root];
    for (let node = pending.pop(); node; node = pending.pop()) {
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
    const paths = vi.spyOn(pointer, 'parsePointer');
    try {
      routeValidationIssues([root], issues);
      expect(paths).toHaveBeenCalledTimes(fields.length);
      for (const field of fields) {
        const kind = field.__parent__?.__childrenByName__?.kind?.__value__;
        const branch = kind === 'x' ? 0 : 1;
        expect(
          readFieldNodeErrors(field).map((issue) => issue.schemaPath),
        ).toEqual([`#/$defs/item/oneOf/${branch}/properties/value/minLength`]);
      }
      expect(root.runtime.globalErrors).toBe(issues);
    } finally {
      paths.mockRestore();
    }
  },
);
