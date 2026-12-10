// What a ticket points at, for the agent to read before it writes a work's Direction (DESIGN.md
// decision 249). A story's own text is rarely the whole of it: the parent ticket, a ticket it
// clones, and a document linked in its description hold the decisions it was written against, and
// a spec drafted before they are read gets decided twice. Pure: the fetched ticket is passed in.

// A URL as a description carries one, up to the first space or closing bracket, and without the
// punctuation that ends the sentence it sits in.
const URL_RE = /https?:\/\/[^\s<>()[\]"'`]+/g
const trimEnd = url => url.replace(/[.,;:!?]+$/, '')

// The tickets and documents `fetched` ({ body, related }) points at, the related tickets first and
// each URL once. The ticket's own page is not a source of itself.
export function ticketSources (key, fetched) {
  const related = (fetched?.related || []).map(t => ({ ref: t.key, label: `${t.key} (${t.relation})${t.title ? `: ${t.title}` : ''}` }))
  const seen = new Set(related.map(t => t.ref))
  const self = new RegExp(`/browse/${key}(?![\\w-])`, 'i')
  const urls = []
  for (const raw of String(fetched?.body || '').match(URL_RE) || []) {
    const url = trimEnd(raw)
    if (seen.has(url) || self.test(url)) continue
    seen.add(url)
    urls.push({ ref: url, label: url })
  }
  return [...related, ...urls]
}

// The block the context doc's Problem section ends with, or '' when the ticket points at nothing.
export function sourcesBlock (key, sources) {
  if (!sources.length) return ''
  return [
    `**Read before the spec.** ${key} points at these. Read each in full, and what each of them links to that bears on the story, before writing the Direction, and say in it what each one settles:`,
    '',
    ...sources.map(s => `- ${s.label}`),
  ].join('\n')
}
