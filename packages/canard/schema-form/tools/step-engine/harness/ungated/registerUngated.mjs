import { registerHooks } from 'node:module';
const fixture = new URL('./ungatedScenes.mts', import.meta.url).href;

registerHooks({
  resolve(specifier, context, next) {
    if (specifier === './injectionCohort.mts' && context.parentURL?.endsWith('/harness/checkInjectionCohort.mts'))
      return { url: fixture, shortCircuit: true };
    return next(specifier, context);
  },
});
