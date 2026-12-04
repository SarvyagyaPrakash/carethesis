import { describe, expect, it } from "vitest";
import { isPersonal } from "./lane";
import { canCacheQuestion } from "./pii";

describe("worker/pipeline/lane & pii", () => {
  it("marks first-person, email, phone, and 6+ digits as personal", () => {
    expect(isPersonal("What is anemia?", "en")).toBe(false);
    expect(isPersonal("My hemoglobin is low", "en")).toBe(true);
    expect(isPersonal("Contact me at user@example.com", "en")).toBe(true);
    expect(isPersonal("Call 98765-43210 for report", "en")).toBe(true);
    expect(isPersonal("Patient ID 123456", "en")).toBe(true);
    expect(isPersonal("Tengo dolor de cabeza", "es")).toBe(true);
  });

  it("rejects caching for personal, >200 chars, PII, and name phrases", () => {
    expect(canCacheQuestion("What is a normal blood sugar level?", "en")).toBe(true);
    expect(canCacheQuestion("My blood sugar is 150", "en")).toBe(false);
    expect(canCacheQuestion("a".repeat(201), "en")).toBe(false);
    expect(canCacheQuestion("Email test@test.org", "en")).toBe(false);
    expect(canCacheQuestion("Phone 9876543210", "en")).toBe(false);
    expect(canCacheQuestion("Record 123456", "en")).toBe(false);
    expect(canCacheQuestion("My name is Raj", "en")).toBe(false);
    expect(canCacheQuestion("The name is Alex", "en")).toBe(false);
  });
});
