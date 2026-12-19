export type Paper = {
  libraryID: number
  key: string
  title: string
  year?: string | number
  tags: readonly (string | { tag: string })[]
}
type Mode = "paper" | "keyword" | "mixed"
type Link = { source: string, target: string, weight: number, evidence: string[] }

// Each unordered pair appears once per group. Evidence IDs point to the other node type.
function pairs(groups: Map<string, Set<string>>) {
  const links = new Map<string, Link>()
  for (const [group, members] of groups) {
    const ids = [...members].sort()
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const source = ids[i], target = ids[j]
        const key = JSON.stringify([source, target])
        let link = links.get(key)
        if (!link) {
          link = { source, target, weight: 0, evidence: [] }
          links.set(key, link)
        }
        link.evidence.push(group)
        link.weight++
      }
    }
  }
  return [...links.values()]
}

// Input is the current collection's regular, non-deleted items, filtered by the adapter.
export function indexPapers(items: readonly Paper[]) {
  const papers = new Map<string, Omit<Paper, "tags">>()
  const labels = new Map<string, string>()
  const byPaper = new Map<string, Set<string>>()
  const byTag = new Map<string, Set<string>>()
  for (const { tags, libraryID, key, title, year } of items) {
    const id = "p:" + libraryID + ":" + key
    if (papers.has(id)) continue
    papers.set(id, { libraryID, key, title, year })
    const keywords = new Set<string>()
    byPaper.set(id, keywords)
    for (const raw of tags) {
      const label = (typeof raw === "string" ? raw : raw.tag).trim()
      const norm = label.toLowerCase()
      if (!norm || norm === "/read" || norm === "/unread" || norm === "/star") continue
      const tag = "t:" + norm
      if (!labels.has(tag)) {
        labels.set(tag, label)
        byTag.set(tag, new Set())
      }
      keywords.add(tag)
      byTag.get(tag)!.add(id)
    }
  }

  // Generate only the requested view. The two indexes are shared across views.
  return function graph(mode: Mode = "paper") {
    const nodes = []
    if (mode !== "keyword") {
      for (const [id, paper] of papers) {
        nodes.push({ data: { id, kind: "paper", ...paper, label: paper.title, tagIDs: [...byPaper.get(id)!] } })
      }
    }
    if (mode !== "paper") {
      for (const [id, label] of labels) {
        const paperIDs = [...byTag.get(id)!]
        nodes.push({ data: { id, kind: "keyword", label, paperIDs, count: paperIDs.length } })
      }
    }
    const links: Link[] = []
    if (mode === "mixed") {
      for (const [source, tags] of byPaper) {
        for (const target of tags) links.push({ source, target, weight: 1, evidence: [] })
      }
    } else {
      for (const link of pairs(mode === "paper" ? byTag : byPaper)) {
        if (mode === "paper") {
          const total = byPaper.get(link.source)!.size + byPaper.get(link.target)!.size
          link.weight /= total - link.weight
        }
        links.push(link)
      }
    }
    const edges = links.map(link => ({ data: {
      id: "e:" + JSON.stringify([link.source, link.target]), ...link
    } }))
    return { nodes, edges }
  }
}
