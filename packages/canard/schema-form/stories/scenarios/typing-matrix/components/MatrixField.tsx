import type { FieldRendererProps } from '../../../../src';

/**
 * Give a leaf input an address without substituting the package's input.
 * @param props - The Form renderer binding for this path.
 * @returns The native input inside a stable locator for its current address.
 */
export function MatrixField({ Input, Label, path, node }: FieldRendererProps) {
  if (node.strategy === 'branch') return <Input />;
  return (
    <div data-testid={path}>
      <Label>{path}</Label>
      <Input />
    </div>
  );
}
