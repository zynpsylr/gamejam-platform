import { describe, expect, it } from "vitest";
import { formatIpAddress } from "@/utils/ip-address";

describe("oturum IP gösterimi", () => {
  it.each([
    ["0000:0000:0000:0000:0000:0000:0000:0000", "Yerel (::1)"],
    ["::1", "Yerel (::1)"],
    ["127.0.0.1", "Yerel (127.0.0.1)"],
    ["193.140.1.20", "193.140.1.20"],
    ["2001:0db8:0012:0034:0000:0000:0000:0000", "2001:db8:12:34::"],
    ["bozuk:değer", null],
    ["", null],
    [null, null],
  ])("%s → %s", (input, expected) => expect(formatIpAddress(input)).toBe(expected));
});
