import { relative, resolve } from 'node:path';
import type { Project } from '../../core/project/config_types.js';
import { ERROR_LIMIT, NO_LINE, type CheckError } from '../errors/parse_errors.js';
import type { Changes } from './check_result.js';

/** eslint's warning for a file it was given but is set to skip. */
const IGNORED_FILE_NOTICE = /^File ignored\b/;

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

  function isNew({ file, line, message }: CheckError): boolean {
    if (IGNORED_FILE_NOTICE.test(message)) {
      return false;
    }

    const hasNoLine = line === NO_LINE;

    return hasNoLine || !files.includes(file) || added.has(file, line);
  }

  const newErrors = locatedErrors.filter(isNew);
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
