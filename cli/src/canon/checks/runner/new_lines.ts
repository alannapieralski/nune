import { relative, resolve } from 'node:path';
import type { Project } from '../../core/project/config_types.js';
import { ERROR_LIMIT, type CheckError } from '../errors/parse_errors.js';
import type { Changes } from './check_result.js';

type CheckLocation = {
  cwd: string;
  project: Project;
};

/** Finds the changed file an error is about. A container may report it under another root. */
function changedFileOf(reportedFile: string, { cwd, project }: CheckLocation, changedPaths: string[]) {
  const localPath = relative(project.repoRoot, resolve(cwd, reportedFile));

  if (changedPaths.includes(localPath)) {
    return localPath;
  }

  const matches = changedPaths.filter((path) => reportedFile.endsWith(`/${path}`));
  const [longestMatch] = matches.sort((first, second) => second.length - first.length);

  return longestMatch;
}

/** Passes the check unless an error is on a line this change added. */
function judgeNewLines(errors: CheckError[], location: CheckLocation, { files, added }: Changes) {
  const locatedErrors = errors.map((error) => {
    const file = changedFileOf(error.file, location, files) ?? error.file;

    return {
      ...error,
      file,
    };
  });

  const newErrors = locatedErrors.filter((error) => !files.includes(error.file) || added.has(error.file, error.line));
  const oldErrorCount = errors.length - newErrors.length;

  return {
    ok: newErrors.length === 0,
    output: `${newErrors.length} on new lines, ${oldErrorCount} already there`,
    errors: newErrors.slice(0, ERROR_LIMIT),
  };
}

export {
  judgeNewLines,
};
