import { readFileSync } from "node:fs";

import { afterEach, describe, expect, it, vi } from "vitest";

import { CityPlanError, STOCK_CITY } from "@/features/driving/sim";

import { chosenCity, loadCity } from ".";

const answer = (body: string, status = 200) =>
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.resolve(new Response(body, { status }))),
  );

afterEach(() => vi.unstubAllGlobals());

describe("the city to drive in", () => {
  it("comes from the address", () => {
    expect(chosenCity("")).toBe("center");
    expect(chosenCity("?city=garden")).toBe("garden");
  });

  it("is read from its file", async () => {
    answer(readFileSync("public/cities/center.json", "utf8"));
    expect(await loadCity("center")).toMatchObject(STOCK_CITY);
    expect(fetch).toHaveBeenCalledWith("/cities/center.json", {
      cache: "no-store",
    });
  });

  it("is never another one when something is wrong", async () => {
    answer("<!doctype html>");
    await expect(loadCity("nowhere")).rejects.toThrow(
      "There is no file cities/nowhere.json",
    );
    answer("", 404);
    await expect(loadCity("nowhere")).rejects.toThrow(CityPlanError);
    answer("{ name: 3 }");
    await expect(loadCity("broken")).rejects.toThrow("is not JSON");
    answer("{}");
    await expect(loadCity("empty")).rejects.toThrow('"map"');
    await expect(loadCity("../secret")).rejects.toThrow("name of a city");
  });
});
