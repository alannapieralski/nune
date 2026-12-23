import type { Project } from '../../canon/core/project/config_types.js';

type WebSite = {
  createLoginLink: (project: Project, runDir: string, user: string) => string;
  sessionCookie: RegExp;
  fixtureUrl: (runDir: string, name: string) => string | undefined;
};

export {
  type WebSite,
};
