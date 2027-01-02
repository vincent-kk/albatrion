import type { Optional } from '@aileron/declare';
import type { AnalysisContext } from '../../../../../types/analysis';
import type { PropertyDeclaration, SchemaTypeName } from '../../../../../../../structures/blueprint';
import { intersectAllowedTypes } from '../../../../../../../foundations/utils/nodeIdentity/intersectAllowedTypes';
import { readAllowedTypes } from '../../../../../utils/allowedTypes/readAllowedTypes';

/** Leave of the types so far those that a declaration states as well. */
export const intersectStatedTypes = (
  { options }: AnalysisContext,
  allowed: Optional<readonly SchemaTypeName[]>,
  { schema, schemaPath }: PropertyDeclaration,
): Optional<readonly SchemaTypeName[]> =>
  intersectAllowedTypes(allowed, readAllowedTypes(schema, schemaPath, options));
