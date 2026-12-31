import { describe, expect, it } from "vitest";
import { createSaveQueue } from "./saveQueue";

describe("createSaveQueue", () => {
  it("sends immediately when idle, then only the latest value after the in-flight one settles", () => {
    const sent: number[] = [];
    const dones: (() => void)[] = [];
    const q = createSaveQueue<number>((v, done) => {
      sent.push(v);
      dones.push(done);
    });
    q.push(1);
    expect(sent).toEqual([1]);
    q.push(2);
    q.push(3);
    expect(sent).toEqual([1]); // 2 and 3 wait
    expect(q.busy).toBe(true);
    dones[0]!();
    expect(sent).toEqual([1, 3]); // 2 was superseded
    dones[1]!();
    expect(q.busy).toBe(false);
    q.push(4);
    expect(sent).toEqual([1, 3, 4]);
  });
});
