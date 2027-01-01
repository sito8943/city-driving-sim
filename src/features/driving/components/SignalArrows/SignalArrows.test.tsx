import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { TurnSignal } from "@/features/driving/sim";

import { SignalArrows } from ".";

it("names the signal, also between blinks", () => {
  const off = { left: false, right: false };
  const { container, rerender } = render(
    <SignalArrows signal={TurnSignal.Off} arrows={off} />,
  );
  const silent = screen.getByRole("img").getAttribute("aria-label");
  rerender(
    <SignalArrows
      signal={TurnSignal.Left}
      arrows={{ left: true, right: false }}
    />,
  );
  const lit = screen.getByRole("img").getAttribute("aria-label");
  expect(lit).not.toBe(silent);
  expect(container.querySelectorAll(".on")).toHaveLength(1);
  rerender(<SignalArrows signal={TurnSignal.Left} arrows={off} />);
  expect(screen.getByRole("img").getAttribute("aria-label")).toBe(lit);
  expect(container.querySelectorAll(".on")).toHaveLength(0);
});
