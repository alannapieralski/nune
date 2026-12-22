import type { Command } from './command.js';
import type { Project } from './project/config_types.js';

type HouseRule = {
  name: string;
  ext: string[];
  message: string;
  find: (text: string) => number[];
};
type FixtureRecord = {
  name: string;
  type: string;
  id: string;
  uuid: string;
  url: string | null;
};
type FixtureRemoval = {
  removed: number;
  left: FixtureRecord[];
  error: string;
};
type StarterConfig = {
  settingLines: string[];
  checkLines: string[];
};

type Stack = {
  type: string;
  commands: Record<string, Command>;
  usage: string[];
  passthroughCommands: string[];
  flagsWithValue: string[];
  houseRules: HouseRule[];
  removeFixtures: (project: Project, runDir: string) => FixtureRemoval;
  matches: (root: string) => boolean;
  starterConfig: (root: string) => StarterConfig;
};

const NOTHING_REMOVED: FixtureRemoval = {
  removed: 0,
  left: [],
  error: '',
};

export {
  NOTHING_REMOVED,
  type FixtureRecord,
  type FixtureRemoval,
  type HouseRule,
  type Stack,
  type StarterConfig,
};
