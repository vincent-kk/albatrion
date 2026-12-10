import { type FieldInputDefinition, type FieldInputProps, type JSONSchema } from '@/schema-form';

/** Keeps literal schema types so a typed form handle can read the value shape. */
export const defineSchema = <const Schema extends JSONSchema>(schema: Schema) =>
  schema;

/** Branch array input that only lays out the item inputs.
 * @param props - FieldInput props supplied by Form.
 * @returns One row per item node. */
export function RowsInput({ ChildFields }: FieldInputProps) {
  return (
    <div>
      {ChildFields.map((Child, index) => (
        <Child key={index} />
      ))}
    </div>
  );
}

export const rowsDefinition: FieldInputDefinition[] = [
  { test: { type: 'array' }, Component: RowsInput },
];

export const bulkSchema = defineSchema({
  type: 'object',
  properties: {
    items: {
      type: 'array',
      items: { type: 'object', properties: { id: { type: 'number' } } },
    },
  },
});

export class MockIntersectionObserver {
  static instances: MockIntersectionObserver[] = [];
  readonly observed = new Set<Element>();
  constructor(readonly callback: IntersectionObserverCallback) {
    MockIntersectionObserver.instances.push(this);
  }
  observe(element: Element) {
    this.observed.add(element);
  }
  unobserve(element: Element) {
    this.observed.delete(element);
  }
  disconnect() {
    this.observed.clear();
  }
  intersect(element: Element) {
    this.callback(
      [{ target: element, isIntersecting: true } as IntersectionObserverEntry],
      this as unknown as IntersectionObserver,
    );
  }
}

export type IdleCallback = (deadline: {
  didTimeout: boolean;
  timeRemaining: () => number;
}) => void;

export const idleQueue: IdleCallback[] = [];
