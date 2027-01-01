import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Stars } from "./Stars";

describe("Stars", () => {
  it("offers half and whole steps as radios and reports the pick", () => {
    const onPick = vi.fn();
    render(<Stars value={2.5} onPick={onPick} />);
    const radios = screen.getAllByRole("radio");
    expect(radios).toHaveLength(10);
    expect(screen.getByRole("radio", { name: "2.5 stars" })).toHaveAttribute("aria-checked", "true");
    fireEvent.click(screen.getByRole("radio", { name: "3.5 stars" }));
    expect(onPick).toHaveBeenCalledWith(3.5);
    fireEvent.click(screen.getByRole("radio", { name: "1 star" }));
    expect(onPick).toHaveBeenCalledWith(1);
  });
  it("read-only rendering has no controls", () => {
    render(<Stars value={4} />);
    expect(screen.queryAllByRole("radio")).toHaveLength(0);
  });
});
