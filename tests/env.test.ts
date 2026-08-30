import { afterEach, describe, expect, it, vi } from "vitest";
import { getSecUserAgent } from "@/lib/env";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("server environment validation", () => {
  it.each(["", "EquityLens/1.0", "EquityLens/1.0 your-email@example.com"])(
    "rejects an unusable SEC_USER_AGENT: %s",
    (value) => {
      vi.stubEnv("SEC_USER_AGENT", value);
      expect(() => getSecUserAgent()).toThrowError(/SEC_USER_AGENT/);
    },
  );

  it("accepts an application identifier with a non-placeholder contact format", () => {
    vi.stubEnv("SEC_USER_AGENT", "EquityLens/1.0 research@example.org");
    expect(getSecUserAgent()).toBe("EquityLens/1.0 research@example.org");
  });
});
