export function translate(key, values = []) {
  return key.replace(/\{(\d+)\}/g, (token, index) =>
    index < values.length ? String(values[index] ?? "") : token,
  );
}

export function translateMessage(message, depth = 0) {
  if (typeof message !== "string" || !message || depth > 4)
    return message ?? "";
  // Electron wraps rejected IPC calls. Present the underlying user-facing error.
  const failure =
    /^(?:Error: )?Error invoking remote method '[^']+': (?:Error: )?([\s\S]+)$/.exec(
      message,
    );
  if (failure) return translateMessage(failure[1], depth + 1);
  if (message.startsWith("Error: "))
    return translateMessage(message.slice(7), depth + 1);
  return message;
}
