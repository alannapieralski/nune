import type { Project } from '../../../canon/core/project/config_types.js';
import type { Step } from '../steps/steps.js';
import type { WebSite } from '../web_site.js';
import type { Target } from './target.js';

type PageMode = 'check' | 'baseline' | 'compare';
type PageRequest = {
  site: WebSite;
  project: Project;
  runDir: string;
  target: Target;
  mode: PageMode;
  widths: number[];
  steps?: {
    name: string;
    list: Step[];
  };
  user?: string;
  mask?: string[];
  tolerance?: number;
};

export {
  type PageMode,
  type PageRequest,
};
