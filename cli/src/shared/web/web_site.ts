import type { Project } from '../../parent/core/project/config_types.js';

type WebSite = {
  createLoginLink: (project: Project, user: string) => string;
  sessionCookie: RegExp;
  fixtureUrl: (runDir: string, name: string) => string | undefined;
};

export {
  type WebSite,
};
