import type {
  SchemaInput,
  TemplateArrangement,
  TemplateIdentity,
} from '../../../types/analysis';

/**
 * Describe what decides which slot lays out the children for others.
 * @param inputs - The contributions of the slot.
 * @param identity - What the template is known by.
 * @returns The shape and the variant, used only to defer recursive edges, and the arrangement that tells whether two uses of a variant
 *   come to their children in one order.
 */
export function describeArrangement(
  inputs: readonly SchemaInput[],
  { locations, order }: Pick<TemplateIdentity, 'locations' | 'order'>,
): TemplateArrangement {
  const places = listDistinct(locations);
  const supplies = inputs.every(({ gates }) => !gates.length)
    ? places
    : listDistinct(
        locations.map((location, index) => [
          location,
          inputs[index].gates.length > 0,
        ]),
      );
  const shape = describeSet(places);
  const variant = supplies === places ? shape : describeSet(supplies);
  return {
    shape,
    variant,
    arrangement:
      supplies.length < 2 && !order
        ? variant
        : JSON.stringify([supplies, order]),
  };
}

/** Encode entries without their repetition, in the order they come first. */
const listDistinct = (entries: readonly unknown[]): readonly string[] => {
  const encoded = entries.map((entry) => JSON.stringify(entry));
  return encoded.length < 2 ? encoded : [...new Set(encoded)];
};

/** Encode distinct entries without their order. */
const describeSet = (entries: readonly string[]) =>
  JSON.stringify([...entries].sort());
