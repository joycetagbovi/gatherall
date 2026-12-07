export function csvRow(values: readonly unknown[]) {
  return values.map((value) => {
    let text = value === null || value === undefined ? "" : value instanceof Date ? value.toISOString() : String(value);
    if (typeof value === "string" && /^[\s\uFEFF]*[=+\-@\t\r\n]/.test(text)) text = "'" + text;
    return '"' + text.replaceAll('"', '""') + '"';
  }).join(",") + "\r\n";
}
export function csvDownload(slug: string, body: BodyInit) {
  return new Response(body, { headers: {
    "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${slug}.csv"`,
    "Cache-Control": "private, no-store",
  } });
}
