import { describe, expect, it } from "vitest";
import type { z } from "zod";

import { knowledgeFiles, noteFrontMatterSchema } from "./schema";

const FORBIDDEN = /salary|compensation|pay|ctc|national|nid|passport|ssn/i;

function fieldNames(schema: z.ZodObject, prefix = ""): string[] {
  return Object.entries(schema.shape).flatMap(([key, value]) => {
    const name = prefix + key;
    const inner = value as z.ZodType;
    return "shape" in inner ? [name, ...fieldNames(inner as z.ZodObject, `${name}.`)] : [name];
  });
}

describe("knowledge schema privacy", () => {
  it("has no field for salary or national ID data", () => {
    const schemas = [...Object.values(knowledgeFiles).map((f) => f.schema), noteFrontMatterSchema];
    const names = schemas.flatMap((s) => fieldNames(s as z.ZodObject));

    expect(names).toContain("location.city"); // sanity: nested fields are scanned
    expect(names.filter((n) => FORBIDDEN.test(n))).toEqual([]);
  });
});
