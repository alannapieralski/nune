import { homedir } from 'node:os';
import { join } from 'node:path';

export const nuneHome = () => process.env.NUNE_HOME || join(homedir(), '.nune');

export const projectsDir = () => join(nuneHome(), 'projects');

export const projectFile = (project: string) => join(projectsDir(), `${project}.yml`);

export const stateFile = (project: string) => join(nuneHome(), 'state', `${project}.json`);

export const runsDir = (project: string) => join(nuneHome(), 'runs', project);

export const runDir = (project: string, ticket: string) => `${join(runsDir(project), ticket)}/`;
