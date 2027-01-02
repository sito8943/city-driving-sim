import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { StartFailure } from ".";

describe("StartFailure", () => {
  it("lists what is wrong in a city", () => {
    render(<StartFailure problems={["Line 3 is short.", "No avenue."]} />);
    expect(screen.getByRole("alert")).toHaveTextContent("badCity");
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByText("Line 3 is short.")).toBeVisible();
  });

  it("gives the other reasons when it is not the city", () => {
    render(<StartFailure problems={[]} />);
    expect(screen.getByRole("alert")).toHaveTextContent("status.failed");
    expect(screen.queryByRole("list")).toBeNull();
  });
});
