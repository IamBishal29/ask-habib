import { describe, expect, it } from "vitest";

import { redact, type RedactionCategory } from "./redact";

// All values are synthetic. Never put real CV text in tests.
const dropped: [string, RedactionCategory][] = [
  ["NID: 1234567890", "nationalId"],
  ["National ID No. 19901234567890123", "nationalId"],
  ["Passport Number: A01234567", "nationalId"],
  ["Birth Registration: 12345678901234567", "nationalId"],
  ["TIN No: 123456789012", "nationalId"],
  ["Expected Salary: 1,50,000 BDT", "salary"],
  ["Current salary 120k per month", "salary"],
  ["Compensation: USD 3000", "salary"],
  ["Salary: Negotiable", "salary"],
  ["Negotiable", "salary"],
  ["Date of Birth: 01 Jan 1990", "personal"],
  ["DOB - 1990-01-01", "personal"],
  ["Father's Name: Someone", "personal"],
  ["Mothers name: Someone", "personal"],
  ["Religion: Something", "personal"],
  ["Marital Status: Single", "personal"],
  ["Nationality: Freedonian", "personal"],
  ["Blood Group: O+", "personal"],
  ["Gender: Male", "personal"],
  ["Permanent Address: House 1, Road 2, Springfield", "personal"],
];

const kept = [
  "Built authentication with Passport.js and JWT",
  "Developed a salary processing module for a payroll system",
  "Senior Software Engineer, Acme Corp (2021 - present)",
  "Cut API latency by 40% for 2,000,000 monthly users",
  "Phone: +880 1711-123456",
  "Phone: 01711123456",
  "Phone: 8801711123456",
  "2012-2016 BSc in Computer Science",
  "Dhaka, Bangladesh",
  "Mentored a team of 6 developers",
];

describe("redact", () => {
  it.each(dropped)("drops %j as %s", (line, category) => {
    const { text, report } = redact(`Intro\n${line}\nOutro`);
    expect(text).toBe("Intro\nOutro");
    expect(report[category]).toBe(1);
  });

  it.each(kept)("keeps %j", (line) => {
    const { text, report } = redact(line);
    expect(text).toBe(line);
    expect(report).toEqual({ nationalId: 0, salary: 0, personal: 0 });
  });

  it("drops the value on the next line when the label ends the line", () => {
    const { text, report } = redact("Present Address:\n\n House 1, Road 2\nSkills");
    expect(text).toBe("\nSkills");
    expect(report.personal).toBe(2);
  });

  it("masks bare ID-length numbers inside other lines", () => {
    const { text, report } = redact("Reference code 1234 567 890 and 1234567890123 here");
    expect(text).toBe("Reference code [REDACTED] and [REDACTED] here");
    expect(report.nationalId).toBe(2);
  });

  it("reports counts only, never the removed values", () => {
    const { report } = redact("NID: 1234567890\nExpected salary: 100000");
    expect(JSON.stringify(report)).not.toMatch(/1234567890|100000/);
  });
});
