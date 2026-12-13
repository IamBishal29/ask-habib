import path from "node:path";

import { beforeAll, describe, expect, it } from "vitest";

import { loadKnowledgeBase, type KnowledgeBase } from "@/lib/knowledge";

import { createNumberCheck, extractNumbers, type NumberCheck } from "./numbers";

const keys = (text: string) => extractNumbers(text).map((n) => n.key);

describe("extractNumbers", () => {
  it.each([
    ["8+ years", ["8 years"]],
    ["an 8-year career", ["8 years"]],
    ["**3.5** years", ["3.5 years"]],
    ["eight years", ["8 years"]],
    ["between 50 and 60%", ["50%", "60%"]],
    ["50–70% faster", ["50%", "70%"]],
    ["50% to 70%", ["50%", "70%"]],
    ["forty percent", ["40%"]],
    ["from 30+ to 1-5 tickets", ["30", "1", "5"]],
    ["April 2021", ["2021-04"]],
    ["2021-04 to present", ["2021-04"]],
    ["from 2014 to 2018.", ["2014", "2018"]],
    ["in 2021 and 3 years later", ["2021", "3 years"]],
    [".NET 8 and .NET 4.5.2", ["8", "4.5.2"]],
    ["1,200 users", ["1200"]],
    ["a 10x gain", ["10x"]],
    ["24/7 on-call", ["24", "7"]],
    ["call +88 017-5084 3915", ["+8801750843915"]],
    ["passed AZ-204", ["204"]],
  ])("reads %j", (text, expected) => {
    expect(keys(text)).toEqual(expected);
  });

  it.each([
    ["names that contain digits", "AWS S3, EC2 and J2EE"],
    ["citation markers", "Led a team [exp-acme-2021] [award-best-2025]."],
    ["list markers", "1. ShopAssist\n2. TalentLens\n3) Hishab"],
    ["links and emails", "See https://x.test/in/habib-774 or habib2@x.test"],
    ["ordinals", "his 1st and 2nd roles"],
    ["ordinary number words", "one of his projects"],
  ])("ignores %s", (_, text) => {
    expect(keys(text)).toEqual([]);
  });
});

describe("createNumberCheck", () => {
  let kb: KnowledgeBase;
  let check: NumberCheck;
  beforeAll(async () => {
    kb = await loadKnowledgeBase(path.join(process.cwd(), "lib/knowledge/__fixtures__/valid"));
    const [first, ...others] = kb.experience;
    kb = {
      ...kb,
      experience: [
        { ...first!, highlights: ["Led 10+ engineers for 3.5 years.", "Cut latency by 50–70%."] },
        ...others,
      ],
    };
    check = createNumberCheck(kb);
  });

  it("accepts facts written in a different format", () => {
    expect(
      check("Since March 2021 he led **10+** engineers for 3.5 years; latency fell 50% to 70%."),
    ).toEqual([]);
    expect(check("He studied from 2012 to 2016.")).toEqual([]);
  });

  it("compares the unit too: 10 engineers do not make 10 years or 10%", () => {
    expect(check("He has 10 years of experience.")).toEqual(["10 years"]);
    expect(check("He has ten years of experience.")).toEqual(["10 years"]);
    expect(check("Costs fell by 10%.")).toEqual(["10%"]);
  });

  it("catches invented years, months and versions, each listed once", () => {
    expect(check("He joined in May 2021 and left in 2023. In 2023 he used .NET 8.")).toEqual([
      "2021-05",
      "2023",
      "8",
    ]);
  });

  it("allows counting entries up to the real total only", () => {
    const total = kb.experience.length;
    expect(check(`He has held ${total} software engineering roles.`)).toEqual([]);
    // Real phrasing that used to be a false alarm.
    expect(check(`${total} of which are engineering roles.`)).toEqual([]);
    expect(check(`He has held ${total + 1} roles.`)).toEqual([String(total + 1)]);
  });

  it("flags a number that only the question mentioned", () => {
    expect(check("Yes, he has 15 years of Java.")).toEqual(["15 years"]);
  });
});
