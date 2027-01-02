import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { IDLE_TELEMETRY } from "@/features/driving/game/constants";
import type { Telemetry } from "@/features/driving/game/types";

import { PoliceNotice } from ".";

const show = (police: Telemetry["police"]) => {
  const telemetry = { ...IDLE_TELEMETRY, police };
  render(
    <PoliceNotice
      game={{ subscribe: () => () => undefined, getTelemetry: () => telemetry }}
    />,
  );
  return screen.getByRole("status");
};

describe("PoliceNotice", () => {
  it("says nothing while nobody has seen anything", () => {
    expect(
      show({ status: "calm", lost: 0, outcome: undefined }),
    ).toBeEmptyDOMElement();
  });

  it("asks to stop during a chase, whatever happened before", () => {
    const outcome = { kind: "escaped", count: 1 } as const;
    const notice = show({ status: "chase", lost: 0, outcome });
    expect(notice.querySelector(".chase")).toBeInTheDocument();
    expect(notice.querySelector(".escaped")).not.toBeInTheDocument();
  });

  it("tells how it ended", () => {
    const outcome = { kind: "caught", count: 2 } as const;
    const notice = show({ status: "calm", lost: 0, outcome });
    expect(notice.querySelector(".caught")).toBeInTheDocument();
  });
});
