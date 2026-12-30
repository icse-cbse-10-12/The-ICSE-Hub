// Shared types, constants and helpers for The ICSE Hub

export const GLOBAL_TELEGRAM_LINK = "https://t.me/ICSE_Class10_WPIV"

export const LECTURE_CSV_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vQbiAIZ9t6XtTxBq9sYuSoKDwVLsFXLXXLWuH5tS1xqIW2fdVzHxsOZlZgSw1IVczwReCVtb8Eayi-H/pub?output=csv"

// localStorage keys
export const STORAGE_KEYS = {
  profile: "icsehub:profile",
  streak: "icsehub:streak",
  focus: "icsehub:focusStats",
  checklist: "icsehub:dailyChecklist",
  notes: "icsehub:notes",
  trash: "icsehub:trash",
} as const

export type Tab = "focus" | "notes" | "lectures"

export interface UserProfile {
  name: string
}

export interface StreakData {
  count: number
  lastCompletionDate: string // YYYY-MM-DD of the most recent completed session
}

export interface FocusStats {
  totalFocusSeconds: number
  sessionsCompleted: number
}

export interface ChecklistItem {
  id: string
  label: string
  done: boolean
}

export interface DailyChecklist {
  date: string // YYYY-MM-DD this list belongs to
  items: ChecklistItem[]
}

export interface Note {
  id: string
  text: string
  history: string[] // previous text states, newest first, max 3
  createdAt: number
  updatedAt: number
}

export interface TrashedNote extends Note {
  deletedAt: number
}

export interface LectureRow {
  chapter: string
  videoTitle: string
  youTubeId: string
  notesTelegramLink: string
  notesDriveLink?: string
  videoUrl?: string
  publishedAt?: string
  subject: string
}

export const DEFAULT_CHECKLIST_ITEMS: ChecklistItem[] = [
  { id: "revise", label: "Revise 1 chapter", done: false },
  { id: "focus", label: "Complete 1 focus session", done: false },
  { id: "mock", label: "Solve 5 mock questions", done: false },
]

export function todayKey(date = new Date()): string {
  return date.toISOString().slice(0, 10)
}

export type Rank = "Novice" | "Scholar" | "Board Topper"

export function computeRank(totalFocusSeconds: number): Rank {
  const hours = totalFocusSeconds / 3600
  if (hours >= 20) return "Board Topper"
  if (hours >= 5) return "Scholar"
  return "Novice"
}

/**
 * Robust CSV line parser handling quoted fields with embedded commas / quotes.
 */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ""
  let inQuotes = false

  for (let i = 0; i < text.length; i++) {
    const char = text[i]
    const next = text[i + 1]

    if (inQuotes) {
      if (char === '"' && next === '"') {
        field += '"'
        i++
      } else if (char === '"') {
        inQuotes = false
      } else {
        field += char
      }
    } else if (char === '"') {
      inQuotes = true
    } else if (char === ",") {
      row.push(field)
      field = ""
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && next === "\n") i++
      row.push(field)
      rows.push(row)
      row = []
      field = ""
    } else {
      field += char
    }
  }
  // flush trailing field/row
  if (field.length > 0 || row.length > 0) {
    row.push(field)
    rows.push(row)
  }
  return rows.filter((r) => r.some((cell) => cell.trim() !== ""))
}

/**
 * Bulletproof YouTube ID extraction with URL parameter stripping and validation.
 * Handles:
 *   - Full URLs (youtube.com/watch?v=, youtu.be/, youtube.com/embed/)
 *   - URL parameters (?si=..., &t=..., etc.)
 *   - Bare 11-character IDs
 *   - Invalid entries (returns empty string gracefully)
 */
export function extractYouTubeId(raw: string): string {
  if (!raw || typeof raw !== "string") return ""
  const value = raw.trim()
  if (!value) return ""
  if (/^[\w-]{11}$/.test(value)) return value

  try {
    const candidate = value.startsWith("//")
      ? `https:${value}`
      : /^[a-z][a-z0-9+.-]*:\/\//i.test(value)
        ? value
        : `https://${value}`
    const url = new URL(candidate)
    if (url.protocol !== "https:" && url.protocol !== "http:") return ""

    const host = url.hostname.toLowerCase().replace(/^www\./, "")
    const parts = url.pathname.split("/").filter(Boolean)
    let id = ""

    if (host === "youtu.be") {
      id = parts[0] || ""
    } else if (["youtube.com", "m.youtube.com", "music.youtube.com", "youtube-nocookie.com"].includes(host)) {
      id = url.searchParams.get("v") || (
        ["embed", "shorts", "live", "v"].includes(parts[0] || "") ? parts[1] : ""
      ) || ""
    }

    return /^[\w-]{11}$/.test(id) ? id : ""
  } catch {
    return ""
  }
}

function safeHttpsLink(raw: string, allowedHosts: string[]): string {
  if (!raw) return ""
  try {
    const url = new URL(raw.trim())
    return url.protocol === "https:" && allowedHosts.includes(url.hostname.toLowerCase())
      ? url.toString()
      : ""
  } catch {
    return ""
  }
}

function inferSubject(title: string): string {
  const t = title.toLowerCase()
  const rules: Array<[RegExp, string]> = [
    [/\b(physics|force|work, power|energy|spectrum|refraction|lens|machines|electrostatics|current electricity|heat)\b/, "Physics"],
    [/\b(chemistry|chemical|bonding|periodic table|electrolysis|acid|base|salt|organic chemistry|hydrocarbon|iupac|mole concept|stoichiometry|analytical chemistry)\b/, "Chemistry"],
    [/\b(biology|photosynthesis|chromosome|cell division|genetics|transpiration|roots|absorption|plant|human reproduction|nervous system)\b/, "Biology"],
    [/\b(maths|mathematics|banking|shares|dividend|gst|goods and service tax|inequation|quadratic|trigonometry|mensuration|statistics)\b/, "Maths"],
    [/\b(geography|climate|water resources|natural vegetation|soil resources|topography|transport)\b/, "Geography"],
    [/\b(history|independence|national movement|nationalism|revolt of 1857|first war|lord lytton)\b/, "History"],
    [/\b(civics|union parliament|president|vice president|judiciary|prime minister)\b/, "Civics"],
    [/\b(english language|specimen paper|grammar|voice|composition|letter writing)\b/, "English Language"],
    [/\b(english literature|julius caesar|photographer|the elevator|prose|poem|drama)\b/, "English Literature"],
    [/\b(java|computer|wrapper classes|autoboxing|method conversion)\b/, "Computer"],
  ]
  return rules.find(([pattern]) => pattern.test(t))?.[1] || "General"
}

function inferChapter(title: string): string {
  const t = title.toLowerCase()
  const rules: Array<[RegExp, string]> = [
    [/force/, "Force"], [/goods and service tax|\bgst\b/, "Goods and Service Tax"],
    [/periodic table/, "Periodic Table"], [/chromosome|cell division/, "Structure of Chromosomes and Cell Division"],
    [/banking/, "Banking"], [/work, power|work and power/, "Work, Power and Energy"],
    [/genetics/, "Genetics"], [/climate/, "Climate"], [/union parliament/, "The Union Parliament"],
    [/shares.*dividend|dividend.*shares/, "Shares and Dividends"], [/chemical bonding|types of chemical bonds|octet|duplet/, "Chemical Bonding"],
    [/acids, bases|acids bases|salts/, "Acids, Bases and Salts"], [/photosynthesis/, "Photosynthesis"],
    [/organic chemistry|hydrocarbon|iupac|functional groups/, "Organic Chemistry"], [/water resources/, "Water Resources"],
    [/electrolysis/, "Electrolysis"], [/first war|revolt of 1857/, "The First War of Independence (1857)"],
    [/chemical coordination/, "Chemical Coordination in Plants"], [/natural vegetation/, "Natural Vegetation"],
    [/spectrum/, "Spectrum"], [/refraction.*lens|lens/, "Refraction through a Lens"], [/julius caesar/, "Julius Caesar"],
    [/second phase of national movement/, "The Second Phase of the National Movement"], [/president.*vice president/, "The President and Vice-President"],
    [/photographer/, "With the Photographer"], [/transpiration/, "Transpiration"], [/mole concept|stoichiometry/, "Mole Concept and Stoichiometry"],
    [/the elevator/, "The Elevator"], [/refraction at plane/, "Refraction at Plane Surfaces"], [/absorption by roots/, "Absorption by Roots"],
    [/growth of nationalism/, "Growth of Nationalism"], [/linear inequation/, "Linear Inequations"], [/analytical chemistry/, "Analytical Chemistry"],
    [/machines/, "Machines"], [/soil resources/, "Soil Resources"], [/wrapper classes|autoboxing/, "Wrapper Classes and Autoboxing"],
  ]
  return rules.find(([pattern]) => pattern.test(t))?.[1] || "General"
}

/**
 * Converts Stein API (capital-letter keys) to LectureRow format.
 */
export function stdinToLectures(
  data: Array<{
    Chapter?: string
    VideoTitle?: string
    YouTubeID?: string
    NotesTelegramLink?: string
    NotesDriveLink?: string
    VideoURL?: string
    PublishedAt?: string
    Subject?: string
  }>,
): LectureRow[] {
  return data.flatMap((row) => {
    const videoTitle = (row.VideoTitle || "").trim()
    const youTubeId = extractYouTubeId(row.YouTubeID || "") || extractYouTubeId(row.VideoURL || "")
    if (!videoTitle || !youTubeId) return []
    const subject = (row.Subject || "").trim() || inferSubject(videoTitle)
    return [{
      chapter: (row.Chapter || "").trim() || inferChapter(videoTitle),
      videoTitle,
      youTubeId,
      notesTelegramLink: safeHttpsLink((row.NotesTelegramLink || "").trim(), ["t.me"]),
      notesDriveLink: safeHttpsLink((row.NotesDriveLink || "").trim(), ["drive.google.com", "docs.google.com"]),
      videoUrl: safeHttpsLink((row.VideoURL || "").trim(), ["youtube.com", "www.youtube.com", "youtu.be", "m.youtube.com", "music.youtube.com", "youtube-nocookie.com"])
        || `https://www.youtube.com/watch?v=${youTubeId}`,
      publishedAt: (row.PublishedAt || "").trim(),
      subject,
    }]
  })
}

/**
 * Maps parsed CSV rows into LectureRow objects. The header row is used to
 * locate columns; falls back to positional mapping if headers are absent.
 * Includes Subject field for dynamic tab filtering.
 */
export function rowsToLectures(rows: string[][]): LectureRow[] {
  if (rows.length === 0) return []
  const normalize = (value: string) => value.replace(/^\uFEFF/, "").trim().toLowerCase().replace(/[^a-z0-9]/g, "")
  const header = rows[0].map(normalize)
  const findIndex = (...names: string[]) => header.findIndex((h) => names.some((n) => h === normalize(n)))
  const chapterIdx = findIndex("Chapter")
  const titleIdx = findIndex("VideoTitle", "Title")
  const idIdx = findIndex("YouTubeID", "YouTube", "VideoID", "Link")
  const notesIdx = findIndex("NotesTelegramLink", "TelegramNotes", "Telegram")
  const subjectIdx = findIndex("Subject")
  const driveIdx = findIndex("NotesDriveLink", "DriveNotes", "GoogleDrive")
  const videoUrlIdx = findIndex("VideoURL", "YouTubeURL")
  const publishedIdx = findIndex("PublishedAt", "PublishedDate")
  const hasHeader = titleIdx !== -1 || idIdx !== -1
  const dataRows = hasHeader ? rows.slice(1) : rows

  return dataRows.flatMap((cols) => {
    const read = (index: number, fallback = "") => index >= 0 ? (cols[index] || "").trim() : fallback
    // Preserve the original five-column positional format for legacy feeds.
    const videoTitle = hasHeader ? read(titleIdx) : (cols[1] || "").trim()
    const rawId = hasHeader ? read(idIdx) : (cols[2] || "").trim()
    const youTubeId = extractYouTubeId(rawId) || extractYouTubeId(read(videoUrlIdx))
    if (!videoTitle || !youTubeId) return []
    const subject = (hasHeader ? read(subjectIdx) : (cols[4] || "").trim()) || inferSubject(videoTitle)
    const chapter = (hasHeader ? read(chapterIdx) : (cols[0] || "").trim()) || inferChapter(videoTitle)
    const telegramLink = hasHeader ? read(notesIdx) : (cols[3] || "").trim()
    return [{
      chapter,
      videoTitle,
      youTubeId,
      notesTelegramLink: safeHttpsLink(telegramLink, ["t.me"]),
      notesDriveLink: safeHttpsLink(read(driveIdx), ["drive.google.com", "docs.google.com"]),
      videoUrl: safeHttpsLink(read(videoUrlIdx), ["youtube.com", "www.youtube.com", "youtu.be", "m.youtube.com", "music.youtube.com", "youtube-nocookie.com"])
        || `https://www.youtube.com/watch?v=${youTubeId}`,
      publishedAt: read(publishedIdx),
      subject,
    }]
  })
}
