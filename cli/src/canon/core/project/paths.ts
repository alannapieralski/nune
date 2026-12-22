import { homedir } from 'node:os';
import { join } from 'node:path';

function nuneHome(): string {
  return process.env.NUNE_HOME || join(homedir(), '.nune');
}

function projectsDir(): string {
  return join(nuneHome(), 'projects');
}

function projectFile(project: string): string {
  return join(projectsDir(), `${project}.yml`);
}

function stateFile(project: string): string {
  return join(nuneHome(), 'state', `${project}.json`);
}

function runsDir(project: string): string {
  return join(nuneHome(), 'runs', project);
}

function runDir(project: string, ticket: string): string {
  return `${join(runsDir(project), ticket)}/`;
}

export {
  projectFile,
  projectsDir,
  runDir,
  runsDir,
  stateFile,
};
