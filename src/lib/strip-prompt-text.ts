// BE sometimes stuffs a wrapper tag (`<prompt>…</prompt>`, `<p>…</p>`,
// legacy inspo-card markup) into `prompt.content`. For the purpose of
// deciding whether a card actually carries a question, we need to see
// through the wrapper to the real text underneath. This helper is
// ported verbatim from the mobile `InteractionCard` logic so the
// routing decision is 1:1 with the app.
//
// Strips anything that looks like an HTML tag (`<tag>`, `</tag>`,
// `<tag …>`) and trims the remainder. Deliberately does NOT decode
// HTML entities — mobile doesn't either, and BE doesn't emit them in
// this field.
export function stripPromptText(s: unknown): string {
  return typeof s === "string"
    ? s.replace(/<\/?[a-z][^>]*>/gi, "").trim()
    : "";
}
