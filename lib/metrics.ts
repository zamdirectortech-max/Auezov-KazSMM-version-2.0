export const indicators = [
  "reach",
  "views",
  "impressions",
  "likes",
  "comments",
  "shares",
  "saves",
  "clicks",
  "visits",
  "watchTime",
  "followers",
];
export function summarize(rows: Record<string, number>[]) {
  const values: Record<string, number> = {};
  for (const key of indicators) {
    const seen = rows.map((row) => row[key]).filter(Number.isFinite);
    if (seen.length) values[key] = seen.reduce((a, b) => a + b, 0);
    if (key === "reach" && seen.length)
      values.average = Math.round(values.reach / seen.length);
  }
  const engaged = rows.filter(
    (row) =>
      row.reach > 0 &&
      ["likes", "comments", "shares", "saves"].some((k) =>
        Number.isFinite(row[k]),
      ),
  );
  if (engaged.length) {
    const interactions = engaged.reduce(
      (sum, r) =>
        sum +
        (r.likes || 0) +
        (r.comments || 0) +
        (r.shares || 0) +
        (r.saves || 0),
      0,
    );
    const reach = engaged.reduce((sum, r) => sum + r.reach, 0);
    values.engagement = Math.round((10000 * interactions) / reach) / 100;
  }
  return values;
}
export function csv(rows: (string | number)[][]) {
  return (
    "\uFEFF" +
    rows
      .map((row) =>
        row
          .map((value) => {
            const cell =
              typeof value === "string" && /^\s*[=+@-]/.test(value)
                ? "'" + value
                : String(value);
            return '"' + cell.replaceAll('"', '""') + '"';
          })
          .join(","),
      )
      .join("\r\n")
  );
}
