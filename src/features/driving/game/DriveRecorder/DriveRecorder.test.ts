import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { DriveRecorder } from ".";

const send = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.useFakeTimers();
  send.mockResolvedValue(new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", send);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  send.mockReset();
});

it("sends entries in batches and what is left when it stops", () => {
  const recorder = new DriveRecorder();
  recorder.add("key", { key: "KeyW", down: true });
  recorder.add("state", { speed: 12.34567 });
  vi.advanceTimersByTime(1000);
  expect(send).toHaveBeenCalledTimes(1);
  const lines = String(send.mock.calls[0][1]?.body).trim().split("\n");
  expect(JSON.parse(lines[0])).toMatchObject({ key: "KeyW", down: true });
  expect(JSON.parse(lines[1])).toMatchObject({ speed: 12.346 });

  vi.advanceTimersByTime(3000);
  expect(send).toHaveBeenCalledTimes(1);

  recorder.add("key", { key: "KeyW", down: false });
  recorder.dispose();
  expect(send).toHaveBeenCalledTimes(2);
});
