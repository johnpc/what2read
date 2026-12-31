import { Amplify } from "aws-amplify";
import { generateClient } from "aws-amplify/data";
import outputs from "../../amplify_outputs.json";
import type { Schema } from "../../amplify/data/resource";

Amplify.configure(outputs);

/** The one browser client. Nobody signs in: every call is a guest (identity pool) call. */
export const backend = generateClient<Schema>({ authMode: "identityPool" });

type Result<T> = { data: T | null | undefined; errors?: { message: string }[] | null };

/** Narrow a `{ data, errors }` result into data, throwing a plain Error for react-query. */
export function unwrap<T>(result: Result<T>): T {
  const first = result.errors?.[0];
  if (first) throw new Error(cleanMessage(first.message));
  if (result.data === null || result.data === undefined) throw new Error("No data returned");
  return result.data;
}

/** AppSync wraps Lambda errors: "... Error: the message" → "the message". */
export function cleanMessage(message: string): string {
  const m = /Error:\s*(.*)$/s.exec(message);
  return (m?.[1] ?? message).trim() || "Something went wrong";
}

/** a.json() fields come back as strings; arguments go out as strings. */
export const fromJson = <T>(v: unknown): T => (typeof v === "string" ? (JSON.parse(v) as T) : (v as T));
export const toJson = (v: unknown): string => JSON.stringify(v);
