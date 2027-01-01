import type { DataSource, RemoteDoc, SourceRef } from './types'
import { clamp } from './lib'

export interface RagResult {
  answer: string
  confidence: number
  latencyMs: number
  sources: SourceRef[]
  readFailed: boolean
}

function norm(s: string): string {
  return s.toLowerCase().replace(/[\s，。？！、：；,.?!:;"'“”‘’（）()【】\[\]《》<>·\-_/\\]/g, '')
}

function bigrams(s: string): string[] {
  const n = norm(s)
  const out: string[] = []
  for (let i = 0; i < n.length - 1; i++) out.push(n.slice(i, i + 2))
  return out
}

function scoreDoc(question: string, doc: RemoteDoc): number {
  const q = norm(question)
  if (!q) return 0
  let score = 0
  for (const kw of doc.keywords) {
    const k = kw.toLowerCase()
    if (q.includes(norm(k))) score += k.length >= 3 ? 14 : 9
  }
  const target = norm(`${doc.name}${doc.snippet}`)
  let overlap = 0
  for (const bg of new Set(bigrams(question))) {
    if (target.includes(bg)) overlap++
  }
  score += Math.min(overlap * 2, 14)
  const nameBase = norm(doc.name.replace(/\.[a-z0-9]+$/i, ''))
  if (nameBase.length >= 3 && q.includes(nameBase)) score += 10
  return score
}

export function retrieve(question: string, kbIds: string[], docs: RemoteDoc[], sources: DataSource[]): SourceRef[] {
  const pool = docs.filter((d) => kbIds.includes(d.kbId))
  const ranked = pool
    .map((d) => ({ d, score: scoreDoc(question, d) }))
    .filter((x) => x.score >= 16)
    .sort((a, b) => b.score - a.score)
    .slice(0, 2)
  return ranked.map(({ d, score }, i) => {
    const source = sources.find((s) => s.id === d.sourceId)
    return {
      docId: d.id,
      name: d.name,
      docNumber: d.docNumber,
      supporting: `文档 #${d.docNumber} · ${i === 0 ? '相关度最高：' : ''}${d.shortCite}`,
      snippet: d.snippet,
      relevance: clamp(Math.round(62 + score * 0.8), 62, 98),
      sourceId: d.sourceId,
      sourceName: source?.name ?? '未知数据源',
    }
  })
}

export function answerQuestion(question: string, kbIds: string[], docs: RemoteDoc[], sources: DataSource[]): RagResult {
  const refs = retrieve(question, kbIds, docs, sources)
  const latencyMs = Math.round(clamp(66 + question.length * 2 + refs.reduce((n, r) => n + r.snippet.length, 0) * 0.16, 72, 260))
  if (refs.length === 0) {
    return {
      answer: '在所选知识库中没有找到足够依据。可以尝试更换知识库范围、换一种问法，或先到「文档管理」检查数据源同步状态。',
      confidence: 0,
      latencyMs: Math.round(latencyMs * 0.8),
      sources: [],
      readFailed: false,
    }
  }
  const body = refs
    .map((r) => r.snippet.replace(/[。.]$/, ''))
    .join('；')
  const cites = refs.map((r, i) => `[${i + 1}] ${r.name}`).join('、')
  const confidence = clamp(Math.round(62 + refs[0].relevance * 0.22 + (refs.length > 1 ? 5 : 0)), 66, 96)
  const readFailed = refs.some((r) => sources.find((s) => s.id === r.sourceId)?.status === 'failed')
  return {
    answer: `根据所选知识库：${body}。相关来源：${cites}。`,
    confidence,
    latencyMs,
    sources: refs,
    readFailed,
  }
}

export function renderAnswerWithCites(answer: string): Array<{ text: string; cite?: string }> {
  const parts: Array<{ text: string; cite?: string }> = []
  const re = /\[(\d+)\]/g
  let last = 0
  let m: RegExpExecArray | null
  while ((m = re.exec(answer))) {
    if (m.index > last) parts.push({ text: answer.slice(last, m.index) })
    parts.push({ text: m[0], cite: m[1] })
    last = m.index + m[0].length
  }
  if (last < answer.length) parts.push({ text: answer.slice(last) })
  return parts
}
