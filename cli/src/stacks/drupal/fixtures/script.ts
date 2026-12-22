import { ERROR_TEXT_LENGTH } from '../../../canon/core/limits.js';
import type { Project } from '../../../canon/core/project/config_types.js';
import type { FixtureRecord } from '../../../canon/core/stack.js';
import { runDrush } from '../drush/drush.js';

type ScriptMessages = {
  CREATED: FixtureRecord;
  URL: {
    name: string;
    url: string;
  };
  REMOVED: {
    uuid: string;
  };
  ERROR: {
    message: string;
  };
  DONE: object;
};

const PHP_OPENING_TAG = /^<\?php\n/;
const SPECS_PLACEHOLDER = 'NUNE_SPECS';
const MESSAGE_PREFIX = 'NUNE_';

/** The PHP script, with the given entities filled in. */
function buildScript(specs: object[], script: string): string {
  const encodedSpecs = Buffer.from(JSON.stringify(specs)).toString('base64');
  const withoutOpeningTag = script.replace(PHP_OPENING_TAG, '');

  return withoutOpeningTag.replace(SPECS_PLACEHOLDER, encodedSpecs);
}

/** Reads the `NUNE_<TAG>:<json>` lines a script prints. */
function messageReader(output: string) {
  const lines = output.split('\n');

  return function read<Tag extends keyof ScriptMessages>(tag: Tag): ScriptMessages[Tag][] {
    const prefix = `${MESSAGE_PREFIX}${tag}:`;
    const taggedLines = lines.filter((line) => line.startsWith(prefix));

    return taggedLines.map((line) => JSON.parse(line.slice(prefix.length)));
  };
}

function crashMessage(exitCode: number, stderr: string): string {
  if (exitCode === 0) {
    return '';
  }

  return stderr.trim().slice(0, ERROR_TEXT_LENGTH) || `drush exit ${exitCode}`;
}

/** Runs PHP on the site with the given entities, and reads the messages it prints. */
function runScript(project: Project, specs: object[], script: string) {
  const { exitCode, stdout, stderr } = runDrush(project, ['php:script', '-'], buildScript(specs, script));
  const readMessages = messageReader(stdout.toString());
  const error = readMessages('ERROR')[0]?.message ?? crashMessage(exitCode, stderr);

  return {
    readMessages,
    error,
  };
}

export {
  runScript,
};
