import { describe, expect, it } from "vitest";
import { normaliseError } from "./api";
import { contactName, mergeMessages, preview, windowHoursLeft } from "./chat";
import { fitWithin, rupeeInput } from "./products";
import type { Message } from "./types";
import { ago, dateTime, inr, inrStat, phone } from "./format";

describe("format", () => {
  it("formats paise as INR", () => {
    expect(inr(169800)).toBe("₹1,698.00");
    expect(inr(169800, true)).toBe("₹1,698");
    expect(inr(34950, true)).toBe("₹349.50");
    expect(inr(12345600, true)).toBe("₹1,23,456");
  });
  it("shortens big stat figures the Indian way", () => {
    expect(inrStat(9999900)).toBe("₹99,999");
    expect(inrStat(34950)).toBe("₹350");
    expect(inrStat(51230000)).toBe("₹5.12L");
    expect(inrStat(1234567800)).toBe("₹1.23Cr");
  });
  it("formats Indian phones and leaves others alone", () => {
    expect(phone("+919811110001")).toBe("+91 98111 10001");
    expect(phone("+447700900123")).toBe("+447700900123");
    expect(phone(null)).toBe("");
  });
  it("formats age and IST times", () => {
    expect(ago(0)).toBe("just now");
    expect(ago(0.5)).toBe("30 min ago");
    expect(ago(2.9)).toBe("2 h ago");
    expect(ago(50)).toBe("2 d ago");
    expect(dateTime("2026-12-29T20:00:00Z")).toMatch(/30 Dec 2026, 1:30\s?am/i);
  });
});

describe("normaliseError (§2.1)", () => {
  it("handles the string shape and Retry-After", () => {
    const e = normaliseError(429, { detail: "Too many failed logins. Try again later." }, "120");
    expect([e.message, e.retryAfter]).toEqual(["Too many failed logins. Try again later.", 120]);
  });
  it("handles the field shape", () => {
    const e = normaliseError(422, { detail: { field: "vpa", message: "vpa: must look like name@bank" } });
    expect([e.field, e.message]).toEqual(["vpa", "Must look like name@bank"]);
    expect(normaliseError(409, { detail: { field: "code", message: "Code K1 is already used by another product" } }).message).toBe("Code K1 is already used by another product");
  });
  it("handles the reason shape with buyer extras", () => {
    const e = normaliseError(400, { detail: { reason: "invalid_code", attempts_left: 2 } });
    expect([e.reason, e.attemptsLeft]).toEqual(["invalid_code", 2]);
    expect(normaliseError(429, { detail: { reason: "rate_limited", retry_after: 27 } }).retryAfter).toBe(27);
  });
  it("handles the pydantic array shape", () => {
    const e = normaliseError(422, { detail: [{ loc: ["body", "code"], msg: "Value error, MORE is reserved for the bot, pick another code" }] });
    expect([e.field, e.message]).toEqual(["code", "MORE is reserved for the bot, pick another code"]);
  });
  it("puts pydantic range and length errors in plain words", () => {
    const at = (type: string, ctx?: Record<string, number>, msg = "server text") =>
      normaliseError(422, { detail: [{ loc: ["body", "x"], msg, type, ctx }] }).message;
    expect(at("greater_than_equal", { ge: 1 })).toBe("Must be at least 1");
    expect(at("string_too_short", { min_length: 1 })).toBe("Can't be empty");
    expect(at("string_too_short", { min_length: 10 })).toBe("Use at least 10 characters");
    expect(at("some_new_type", {}, "Kept as is")).toBe("Kept as is");
  });
  it("falls back when the body is not JSON", () => {
    expect(normaliseError(502, null).message).toBe("Server error. Try again.");
  });
});

describe("chat helpers (§2.5)", () => {
  const msg = (id: number, status: Message["status"] = "sent"): Message => ({
    id, direction: "out", type: "text", text: `m${id}`, media_url: null, location: null, status, category: "service", created_at: "2026-12-30T07:00:00Z",
  });
  it("merges by id, oldest first, newer copies win", () => {
    const held = [msg(1), msg(3)];
    const merged = mergeMessages(held, [msg(3, "read"), msg(2), msg(4)]);
    expect(merged.map((m) => [m.id, m.status])).toEqual([[1, "sent"], [2, "sent"], [3, "read"], [4, "sent"]]);
    expect(mergeMessages(held, [])).toBe(held);
  });
  it("previews text, types and direction", () => {
    const at = "2026-12-30T07:00:00Z";
    expect(preview({ id: 1, direction: "in", type: "text", text: "Hi\nthere", created_at: at })).toBe("Hi there");
    expect(preview({ id: 1, direction: "out", type: "text", text: "Sure", created_at: at })).toBe("You: Sure");
    expect(preview({ id: 1, direction: "in", type: "image", text: null, created_at: at })).toBe("Photo");
    expect(preview({ id: 1, direction: "in", type: "location", text: null, created_at: at })).toBe("Location");
    expect(preview(null)).toBe("No messages");
  });
  it("tracks the 24 h reply window", () => {
    const now = Date.parse("2026-12-30T12:00:00Z");
    expect(windowHoursLeft("2026-12-30T06:00:00Z", now)).toBe(18);
    expect(windowHoursLeft("2026-12-29T11:00:00Z", now)).toBe(0);
    expect(windowHoursLeft(null, now)).toBe(0);
  });
});

describe("contactName", () => {
  it("falls back to the formatted number and hides erased numbers", () => {
    expect(contactName({ name: "Priya", phone: "+919811110001" })).toBe("Priya");
    expect(contactName({ name: null, phone: "+919811110001" })).toBe("+91 98111 10001");
    expect(contactName({ name: null, phone: "erased-12" })).toBe("Erased buyer");
  });
});

describe("product helpers (§2.6)", () => {
  it("fits photos within 1600 px without upscaling", () => {
    expect(fitWithin(4000, 3000, 1600)).toEqual({ w: 1600, h: 1200 });
    expect(fitWithin(3000, 4000, 1600)).toEqual({ w: 1200, h: 1600 });
    expect(fitWithin(800, 600, 1600)).toEqual({ w: 800, h: 600 });
  });
  it("turns paise into the rupee field value", () => {
    expect(rupeeInput(89900)).toBe("899");
    expect(rupeeInput(34950)).toBe("349.50");
    expect(rupeeInput(5)).toBe("0.05");
  });
});

import { looksLikeEmail } from "../screens/Staff";
describe("looksLikeEmail", () => {
  it("accepts ordinary addresses and rejects the rest", () => {
    expect(["ravi@example.com", "a.b+c@shop.co.in"].every(looksLikeEmail)).toBe(true);
    expect(["ravi", "ravi@", "ravi@example", "ra vi@example.com", "@example.com"].some(looksLikeEmail)).toBe(false);
  });
});
