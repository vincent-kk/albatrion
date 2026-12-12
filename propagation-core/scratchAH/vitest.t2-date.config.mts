import base from '../harness/vitest.base.config.mts';

export default {
  ...base,
  test: {
    ...base.test,
    projects: [{
      extends: true,
      test: {
        name: 't2-date',
        environment: 'node',
        dir: new URL('.', import.meta.url).pathname,
        include: ['src/t2-date-write.test.ts'],
      },
    }],
  },
};
