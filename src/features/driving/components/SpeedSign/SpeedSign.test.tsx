import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { SignKind } from "@/features/driving/sim";

import { SpeedSign } from ".";

describe("SpeedSign", () => {
  it("blinks only when the car is too fast", () => {
    const { rerender } = render(
      <SpeedSign notice={{ kind: SignKind.Advised, kmh: 50 }} over={false} />,
    );
    expect(screen.getByRole("img")).toHaveTextContent("50");
    expect(screen.getByRole("img")).not.toHaveClass("over");
    rerender(<SpeedSign notice={{ kind: SignKind.Advised, kmh: 50 }} over />);
    expect(screen.getByRole("img")).toHaveClass("over");
  });

  it("stays blank without a sign", () => {
    render(<SpeedSign notice={undefined} over={false} />);
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });
});
