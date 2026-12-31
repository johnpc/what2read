import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { BookCard } from "./BookCard";
import type { Book } from "@shared/types";

const book: Book = {
  id: "b1",
  hardcoverId: 1,
  title: "A Book",
  authors: ["Someone"],
  description: "",
  coverUrl: null,
  hardcoverUrl: null,
  releaseYear: 2020,
  pages: 300,
  rating: 4.2,
  ratingsCount: 12,
  genres: [],
  hasAudiobook: true,
  audioSeconds: 7200,
  narrators: [],
  note: "",
  addedBy: "Alice",
  nominatedBy: null,
  pickedAt: null,
  createdAt: "",
};

describe("BookCard", () => {
  it("as a picker inside a form, clicking toggles and never submits (regression: opened voting)", () => {
    const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault());
    const onClick = vi.fn();
    render(
      <form onSubmit={onSubmit}>
        <BookCard book={book} onClick={onClick} compact />
      </form>,
    );
    const card = screen.getByRole("button");
    expect(card).toHaveAttribute("type", "button");
    fireEvent.click(card);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("names the nominator when the book is lined up", () => {
    render(<BookCard book={{ ...book, nominatedBy: "Bob" }} showWho compact />);
    expect(screen.getByText("nominated by Bob")).toBeInTheDocument();
  });

  it("shows the audiobook length, pages and rating chips", () => {
    render(<BookCard book={book} showWho />);
    expect(screen.getByText("🎧 2h")).toBeInTheDocument();
    expect(screen.getByText("300 pages")).toBeInTheDocument();
    expect(screen.getByText("4.2 ★ (12)")).toBeInTheDocument();
    expect(screen.getByText("added by Alice")).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
  });
});
