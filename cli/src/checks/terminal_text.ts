const ESCAPE_SEQUENCE = /\u001b\[[0-9;?]*[ -/]*[@-~]|\u001b\][^\u0007]*\u0007/g;
const LINES_KEPT = 20;

export const stripAnsi = (text: string) => text.replace(ESCAPE_SEQUENCE, '');

export const lastLines = (text: string, count = LINES_KEPT) =>
  stripAnsi(text).replace(/\s+$/, '').split('\n').slice(-count).join('\n');
