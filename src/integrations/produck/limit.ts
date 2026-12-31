export async function bounded(response: Response, max = 4000000, id?: number) {
  const reader = response.body?.getReader();
  if (!reader) throw Error("Missing response");
  const decoder = new TextDecoder();
  let size = 0,
    text = "";
  try {
    if (Number(response.headers.get("content-length")) > max)
      throw Error("Response exceeds limit");
    while (true) {
      const r = await reader.read();
      if (r.done) break;
      size += r.value.byteLength;
      if (size > max) throw Error("Response exceeds limit");
      text += decoder.decode(r.value, { stream: true });
      if (id !== undefined) {
        const frames = text.split(/\r?\n\r?\n/);
        text = frames.pop()!;
        for (const frame of frames) {
          const data = frame
            .split(/\r?\n/)
            .filter((x) => x.startsWith("data:"))
            .map((x) => x.slice(5))
            .join("\n");
          if (data && JSON.parse(data).id === id) return JSON.parse(data);
        }
      }
    }
    if (id !== undefined) throw Error("Missing event");
    return JSON.parse(text + decoder.decode()) as unknown;
  } finally {
    await reader.cancel().catch(() => {});
  }
}
