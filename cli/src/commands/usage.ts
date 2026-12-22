const PAGE_ARGUMENTS = 'page <name, /path or @fixture> [--full] [--widths 375,1280] [--baseline | --compare] [--steps file.yml] [--as user] [--mask "a,b"] [--tolerance 0.001] [--ac id]';

export const PAGE_USAGE = `nune ${PAGE_ARGUMENTS}`;

export const USAGE = `nune init | start <KEY> | stop [--keep-fixtures] | active | stage <name> | times | check [--changed] [--only a,b] | ${PAGE_ARGUMENTS} | env [--fix] | seed [file] | unseed | config [--baseline | --write] | drush <args>  (add --pretty for text)`;
