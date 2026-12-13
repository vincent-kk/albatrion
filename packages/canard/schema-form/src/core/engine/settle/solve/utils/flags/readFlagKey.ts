/**
 * Name the decision register of one flag expression at one host.
 * @param schemaPath - Authored address of the `visible`, `readOnly` or `disabled` control
 * @param host - Concrete pointer that anchors the expression's relative reads
 * @returns Key shared by the equation that writes the register and the view that reads it; the
 * leading `flag` keeps it apart from every condition key, which leads with a gate kind
 */
export const readFlagKey = (schemaPath: string, host: string): string =>
  JSON.stringify(['flag', schemaPath, host]);
