import { SCHEMA_TYPE_OBJECT } from '@/schema-form/constants/jsonSchemaTypes';

import type {
  BlueprintNode,
  PropertyDeclaration,
} from '../../../../../../structures/blueprint';
import type { AnalysisContext } from '../../../../types/analysis';
import type { BroughtDeclaration } from '../../../../types/verdict';
import { readSchemaObject } from '../../../../utils/analyze/readSchemaObject';
import { listChildGates } from './listChildGates';

/**
 * Index under which conditions the declarations that stand in an open alternative and give settings to children (`controls.fields`) give
 * children at all. Most nodes have none.
 * @param context - Keeps the joined conditions and what the ways to a declaration ask.
 * @param holders - The declarations of the node by their fragments.
 * @param declarations - The declarations of the node.
 * @returns The conditions by the id of the declaration, undefined for one that gives no children; undefined without such a declaration.
 */
export function indexChildGates(
  context: Pick<AnalysisContext, 'gateWays' | 'admissions' | 'fragments'>,
  holders: ReadonlyMap<number, BroughtDeclaration>,
  declarations: readonly (BroughtDeclaration &
    Pick<PropertyDeclaration, 'id' | 'schema'>)[],
): BlueprintNode['childGates'] {
  const givers = declarations.filter(
    ({ branch, schema }) => branch && readSchemaObject(schema).controls?.fields,
  );
  if (givers.length === 0) return undefined;
  return new Map(
    givers.map((declaration) => [
      declaration.id,
      listChildGates(context, holders, declaration, SCHEMA_TYPE_OBJECT),
    ]),
  );
}
