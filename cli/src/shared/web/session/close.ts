/** Closes a browser or context, ignoring one that is already gone. */
async function closeQuietly(closable: {
  close: () => Promise<void>;
}): Promise<void> {
  await closable.close().catch(() => undefined);
}

export {
  closeQuietly,
};
