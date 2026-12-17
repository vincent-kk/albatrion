import { isPlainObject } from '@winglet/common-utils/filter';

import {
  DECLARATION_SCOPE_FRAGMENT,
} from '@/schema-form/core/engine/foundations/constants/declaration';

import type { ReferenceContext } from '../../../types/analysis';
import type {
  BlueprintNode,
  StoredSourceAddress,
} from '../../../../../structures/blueprint';
import { createReferenceResolver } from '../references/createReferenceResolver';
import { buildOpaqueSourceAddress } from './utils/buildOpaqueSourceAddress';
import type { OpaqueSourceAnalysis, ResolveOpaqueReference } from './utils/opaqueSourceAddress';

/**
 * Compile the source address filter below a template that never projects children.
 * @param context - Resolver inputs from the containing analysis.
 * @param host - Terminal schema with its existing, validated host declarations.
 * @returns A getter for the finite, lazily traversed source layout.
 */
export function createOpaqueSourceLayout(
  context: ReferenceContext,
  host: BlueprintNode,
): () => StoredSourceAddress {
  const { schema: rootSchema, resourceIndex } = context;
  let resolve: ResolveOpaqueReference | undefined;
  const analysis: OpaqueSourceAnalysis = {
    templates: new Map(),
    resolve: (reference, holder) =>
      (resolve ??= createReferenceResolver(rootSchema, resourceIndex))(reference, holder),
  };
  let root: StoredSourceAddress | undefined;
  return () => (root ??= buildOpaqueSourceAddress(
    host.declarations.flatMap(({ schema, schemaPath, scope }) =>
      isPlainObject(schema) ? [{ schema, path: schemaPath, isFragment: scope === DECLARATION_SCOPE_FRAGMENT }] : [],
    ),
    analysis,
  ));
}
