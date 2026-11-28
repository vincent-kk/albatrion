/**
 * Select the identifier keyword shared by resource indexing and validation routing.
 * @param dialect - Effective schema dialect URI, if declared.
 * @returns The key that identifies a schema resource in that dialect.
 */
export const readSchemaIdentifierKeyword = (
  dialect: string | undefined,
): 'id' | '$id' => (dialect?.includes('draft-04') ? 'id' : '$id');
