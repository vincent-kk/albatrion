import type { blueprint } from '@/schema-form/core/engine/processes/compile';

/** Capability fields exposed by the blueprint contract, writable as the collector writes them. */
export type Capabilities = {
  -readonly [Key in keyof ReturnType<
    typeof blueprint
  >['capabilities']]: ReturnType<typeof blueprint>['capabilities'][Key];
};

/** Local signature for the capability collector mocked by this test. */
export type CollectSchemaCapabilities = (
  analysis: { capabilities: Capabilities },
  ...rest: unknown[]
) => void;
