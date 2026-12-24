import fetchDot from "fetch-dot";

/**
 * Extracts all template variables used in a string
 * and returns an object containing their resolved values.
 *
 * Example:
 *  template: "http://url.com/{{kvkNummer}}?foo={{user.id}}"
 *  values: { kvkNummer: "123", user: { id: 5 } }
 *
 *  returns:
 *  { kvkNummer: "123", "user.id": 5 }
 */
export const pickTemplateValues = (template: string, values: Record<string, any>) => {
  // Matches: {{ kvkNummer }} and {{ user.id }} -> captures "kvkNummer" and "user.id"
  const re = /{{\s*([^}|]+?)(?:\s*\|[^}]*)?\s*}}/g;

  const out: Record<string, any> = {};
  let match: RegExpExecArray | null;

  while ((match = re.exec(template)) !== null) {
    const key = match[1].trim();
    out[key] = fetchDot(key, values);
  }

  return out;
};

export const getRowLabel = (row: Record<string, unknown>, fields: string[], fallback: string): string => {
  const parts: string[] = [];
  for (const field of fields) {
    const value = fetchDot(field, row);
    if (typeof value === "number" || (typeof value === "string" && value.trim())) {
      parts.push(String(value).trim());
      if (parts.length === 2) break;
    }
  }
  return parts.join(" ") || fallback;
};
