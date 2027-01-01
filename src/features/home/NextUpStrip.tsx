import { Link } from "react-router";
import type { NextUp } from "./nextUp";
import { whenPhrase } from "./nextUp";
import { summarizeRatings } from "@shared/ratings";

/** One sentence on what is happening and what to do, at the very top of Now. */
export function NextUpStrip({ state }: { state: NextUp }) {
  let body: React.ReactNode;
  let action: React.ReactNode;
  if (state.kind === "voting") {
    const r = state.round;
    body = (
      <>
        <strong>Vote open:</strong> {r.title} · {state.votedCount} voted
        {r.closesAt ? ` · closes ${whenPhrase(r.closesAt)}` : ""}.{" "}
        {state.voted ? "You've voted; change it any time." : "You haven't voted yet."}
      </>
    );
    action = (
      <Link to={`/rounds/${r.id}`} className={state.voted ? "btn-ghost" : "btn-primary"}>
        {state.voted ? "Open the vote" : "Vote now"}
      </Link>
    );
  } else if (state.kind === "reading") {
    body = (
      <>
        <strong>We&apos;re reading</strong> {state.book.title}
        {state.meetingAt ? ` · meeting ${whenPhrase(state.meetingAt)}` : ""} · {state.finishedCount} finished
        {state.finished ? " (you too)" : ""}
        {summarizeRatings(state.book.ratings).avg !== null
          ? ` · ${summarizeRatings(state.book.ratings).avg}★ so far`
          : ""}
        .
      </>
    );
    action = (
      <a href="#reading" className="btn-ghost">
        {state.finished ? "See who's done" : "Mark finished"}
      </a>
    );
  } else if (state.kind === "ready") {
    body = (
      <>
        <strong>No vote running.</strong> {state.nominations} books lined up
        {state.mine ? `, yours is ${state.mine.title}` : ", none of them yours"}.
      </>
    );
    action = (
      <Link to="/rounds/new" className="btn-primary">
        Start the vote
      </Link>
    );
  } else {
    body = state.mine ? (
      <>
        <strong>Waiting on the others.</strong> Your nomination is in; a vote needs two or more.
      </>
    ) : (
      <>
        <strong>Nothing lined up yet.</strong> Line up a book to get the next vote going.
      </>
    );
    action = state.mine ? null : (
      <Link to="/nominate" className="btn-primary">
        Nominate
      </Link>
    );
  }
  return (
    <div
      className="card flex flex-wrap items-center justify-between gap-3 border-accent/30 px-4 py-3"
      data-testid="next-up"
    >
      <p className="text-sm">{body}</p>
      {action}
    </div>
  );
}
