import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Offense, type Deed } from "@/features/driving/sim";

import { DriveReport } from ".";

const show = (deeds: readonly Deed[], unseen = 0) =>
  render(
    <DriveReport
      summary={{ seconds: 125, meters: 2400, topKmh: 96, deeds, unseen }}
      onNewDrive={() => undefined}
    />,
  );

describe("DriveReport", () => {
  it("adds up what the driver was caught for", () => {
    show([
      { kind: Offense.Speeding, limitKmh: 50, topKmh: 96 },
      { kind: Offense.RedLight },
    ]);
    const [, , , total] = screen.getAllByRole("row");
    expect(total).toHaveTextContent("−10");
    expect(total).toHaveTextContent("700");
    expect(screen.getByText("2:05")).toBeInTheDocument();
  });

  it("shows no fines after a clean drive", () => {
    show([]);
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("is closed while driving", () => {
    render(<DriveReport summary={undefined} onNewDrive={() => undefined} />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
