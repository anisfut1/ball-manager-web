import { describe, expect, it } from "vitest";
import { visitorOs } from "./platform";

describe("visitorOs", () => {
  it.each([
    ["Safari iPhone", "Mozilla/5.0 (iPhone; CPU iPhone OS 27_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Mobile/15E148 Safari/604.1", "ios"],
    ["Instagram iPhone", "Mozilla/5.0 (iPhone; CPU iPhone OS 27_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 400.0", "ios"],
    ["Chrome Android", "Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36", "android"],
    ["Mac, ou iPad qui se présente comme tel", "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Safari/605.1.15", "other"],
    ["Windows", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36", "other"],
    ["inconnu", "", "other"],
  ])("%s", (_label, userAgent, os) => {
    expect(visitorOs(userAgent)).toBe(os);
  });
});
