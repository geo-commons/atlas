import { describe, expect, it } from "vitest";
import { getRowLabel, pickTemplateValues } from "@/components/related-tables/utils";

describe("pickTemplateValues", () => {
  it("extracts plain and dot-notation template variables", () => {
    const template = "http://url.com/{{kvkNummer}}?foo={{user.id}}";
    const values = {
      kvkNummer: "123",
      user: { id: 5 },
    };

    expect(pickTemplateValues(template, values)).toEqual({
      kvkNummer: "123",
      "user.id": 5,
    });
  });

  it("supports whitespace in lookups", () => {
    const template = "{{  foo }} {{ user.name }}";
    const values = {
      foo: "HELLO",
      user: { name: "  John  " },
    };

    expect(pickTemplateValues(template, values)).toEqual({
      foo: "HELLO",
      "user.name": "  John  ",
    });
  });

  it("returns undefined for missing keys", () => {
    const template = "{{does.not.exist}}";
    const values = {
      user: { id: 1 },
    };

    expect(pickTemplateValues(template, values)).toEqual({
      "does.not.exist": undefined,
    });
  });

  it("returns an empty object when no template variables are present", () => {
    const template = "https://example.com/static/path";

    expect(pickTemplateValues(template, { foo: "bar" })).toEqual({});
  });
});

describe("getRowLabel", () => {
  it("uses the first two visible values in column order", () => {
    const row = { id: 33, house: 11, address: { street: " Loirestraat " }, city: "Purmerend" };
    expect(getRowLabel(row, ["address.street", "house", "city"], "Adressen")).toBe("Loirestraat 11");
  });

  it("skips empty and complex values but keeps zero", () => {
    const row = { a: " ", b: {}, c: null, d: 0 };
    expect(getRowLabel(row, ["missing", "a", "b", "c", "d"], "Panden")).toBe("0");
  });

  it("falls back to the table title when no display values are available", () => {
    expect(getRowLabel({ id: 42 }, ["name"], "Panden")).toBe("Panden");
  });
});
