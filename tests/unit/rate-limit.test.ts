import { describe, expect, it } from "vitest";
import { checkRateLimit } from "@/lib/rate-limit";

describe("Rate Limiter", () => {
  it("allows requests within the configured window and blocks overflow", () => {
    const key = `test-bucket-${Date.now()}`;
    const r1 = checkRateLimit(key, { limit: 2, windowMs: 10_000 });
    const r2 = checkRateLimit(key, { limit: 2, windowMs: 10_000 });
    const r3 = checkRateLimit(key, { limit: 2, windowMs: 10_000 });

    expect(r1.allowed).toBe(true);
    expect(r1.remaining).toBe(1);
    expect(r2.allowed).toBe(true);
    expect(r2.remaining).toBe(0);
    expect(r3.allowed).toBe(false);
    expect(r3.retryAfterSeconds).toBeGreaterThan(0);
  });
});
