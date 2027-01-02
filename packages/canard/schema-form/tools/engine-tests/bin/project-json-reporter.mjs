import { JsonReporter } from 'vitest/node';

/** Retains project identity for files that run in more than one Vitest project. */
export default class ProjectJsonReporter extends JsonReporter {
  constructor() {
    super({});
  }

  onTestRunEnd(modules, unhandledErrors, reason) {
    this.modules = modules;
    this.runReason = reason;
    this.unhandledErrors = unhandledErrors.map((error) => ({
      name: error.name,
      message: error.message,
      stack: error.stack,
      file: error.VITEST_TEST_PATH,
      lastReportedTitle: error.VITEST_TEST_NAME,
    }));
    return super.onTestRunEnd(modules);
  }

  writeReport(json) {
    const report = JSON.parse(json);
    report.testResults.forEach((result, index) => {
      const module = this.modules[index];
      if (module.moduleId !== result.name) {
        throw new Error(`Cannot identify the project for ${result.name}`);
      }
      result.project = module.project.name;
      const cases = [...module.children.allTests()];
      result.assertionResults.forEach((assertion, caseIndex) => {
        const testCase = cases[caseIndex];
        if (testCase.name !== assertion.title) {
          throw new Error(`Cannot identify the test case for ${assertion.title}`);
        }
        if (assertion.status === 'failed') {
          const messages = testCase.result().errors?.map(({ message }) => message);
          assertion.failureMessages = [...new Set([
            ...(messages ?? []),
            ...assertion.failureMessages,
          ].filter(Boolean))];
        }
      });
    });
    report.runReason = this.runReason;
    report.unhandledErrors = this.unhandledErrors;
    return super.writeReport(JSON.stringify(report));
  }
}
