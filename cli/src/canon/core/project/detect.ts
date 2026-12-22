import { join } from 'node:path';
import { readJsonFile } from '../data/files.js';

type JavaScriptProjectType = 'vue-app' | 'npm-package';
type PackageJson = {
  main?: unknown;
  exports?: unknown;
  files?: unknown;
  scripts?: Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
};

const SCRIPT_NAMES_BY_CHECK = {
  lint: ['lint'],
  typecheck: ['typecheck', 'type-check', 'tsc'],
  test: ['test'],
  build: ['build'],
};

function readPackageJson(root: string): PackageJson | null {
  return readJsonFile<PackageJson>(join(root, 'package.json'));
}

function guessJavaScriptType(root: string): JavaScriptProjectType {
  const packageJson = readPackageJson(root);

  const dependencies = {
    ...packageJson?.dependencies,
    ...packageJson?.devDependencies,
  };

  if (dependencies.vue && dependencies.vite) {
    return 'vue-app';
  }

  const isPublished = packageJson?.main || packageJson?.exports || packageJson?.files;

  if (isPublished) {
    return 'npm-package';
  }

  return 'vue-app';
}

function detectChecks(root: string): Record<string, string> {
  const scripts = readPackageJson(root)?.scripts ?? {};
  const checks: Record<string, string> = {};

  for (const [check, scriptNames] of Object.entries(SCRIPT_NAMES_BY_CHECK)) {
    const script = scriptNames.find((name) => scripts[name]);

    if (script) {
      checks[check] = `npm run ${script}`;
    }
  }

  return checks;
}

export {
  detectChecks,
  guessJavaScriptType,
};
