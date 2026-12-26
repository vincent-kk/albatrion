/** Adapt the pinned AJV service as in benchmarks/distEngine/createBenchmarkValidator.ts. */
export function createValidator(Ajv) {
  const options = { strict: false, allErrors: true, validateSchema: false };
  const ajv = new Ajv(options);
  const guards = new WeakMap();
  let executions = 0;
  return {
    reset: () => {
      executions = 0;
    },
    count: () => executions,
    compile(schema) {
      const validate = ajv.compile(schema);
      return (value) => {
        executions++;
        if (validate(value)) return null;
        return validate.errors.map((error) => ({
          dataPath: error.instancePath,
          keyword: error.keyword,
          message: error.message,
          schemaPath: error.schemaPath,
          details: error.params,
          source: error,
        }));
      };
    },
    compileGuard(root, pointer) {
      const id = root.$id ?? 'https://example.test/generated-guard-root';
      if (!guards.has(root)) {
        const guard = new Ajv(options);
        guard.addSchema(structuredClone(root), id);
        guards.set(root, guard);
      }
      const validate = guards.get(root).getSchema(id + '#' + pointer);
      if (!validate) throw new Error('No guard at ' + pointer);
      return (value) => {
        const result = validate(value);
        if (typeof result !== 'boolean')
          throw new Error('Asynchronous guard at ' + pointer);
        return result;
      };
    },
  };
}
