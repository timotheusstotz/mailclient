/*
  Formatieren im Verfassen-Fenster. Die Arbeit macht Chromiums eigener Editor
  (execCommand): nur so bleibt Strg+Z heil, und zitierte Mails behalten ihr HTML.

  Der Editor schreibt CSS statt <font>: nur dort setzt "inherit" Schrift und
  Farbe auf den Standard des Empfaengers zurueck. In <font color> wuerde daraus
  durchsichtiger Text. Die Einstellung gilt auch beim Tippen, sie muss also
  stehen, bevor jemand schreibt (writeCss), nicht erst beim Klick in der Leiste.
*/

export type TextStyle = 'bold' | 'italic' | 'underline' | 'strikeThrough'
export type ListStyle = 'insertUnorderedList' | 'insertOrderedList'

export interface Choice {
  label: string
  value: string
}

export const DEFAULT_VALUE = 'inherit'

/*
  Ob der Empfaenger eine Schrift sieht, haengt an seinem Geraet. Jeder Stapel
  nennt deshalb danach das Aehnlichste, was dort schon liegt: auf Apple-Geraeten
  San Francisco, New York und SF Mono, unter Windows Segoe UI und Cascadia.
*/
const SANS_FALLBACK = "-apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"
const MONO_FALLBACK = "'SF Mono', Menlo, 'Cascadia Code', Consolas, monospace"

export const FONT_GROUPS: { title: string; fonts: Choice[] }[] = [
  {
    title: 'Modern',
    fonts: [
      { label: 'Standard', value: DEFAULT_VALUE },
      { label: 'Apple-Stil', value: "-apple-system, Inter, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" },
      { label: 'Geist', value: `Geist, ${SANS_FALLBACK}` },
      { label: 'Plus Jakarta Sans', value: `'Plus Jakarta Sans', ${SANS_FALLBACK}` },
      { label: 'Newsreader', value: "Newsreader, 'New York', ui-serif, Georgia, serif" }
    ]
  },
  {
    title: 'Code',
    fonts: [
      { label: 'JetBrains Mono', value: `'JetBrains Mono', ${MONO_FALLBACK}` },
      { label: 'Geist Mono', value: `'Geist Mono', ${MONO_FALLBACK}` }
    ]
  },
  {
    title: 'Auf jedem Gerät',
    fonts: [
      { label: 'Arial', value: 'Arial, Helvetica, sans-serif' },
      { label: 'Calibri', value: 'Calibri, Carlito, sans-serif' },
      { label: 'Verdana', value: 'Verdana, Geneva, sans-serif' },
      { label: 'Georgia', value: 'Georgia, serif' },
      { label: 'Times New Roman', value: "'Times New Roman', Times, serif" },
      { label: 'Courier New', value: "'Courier New', Courier, monospace" }
    ]
  }
]

export const FONTS: Choice[] = FONT_GROUPS.flatMap((group) => group.fonts)

/** Die Stufen von execCommand: 2 = small, 3 = medium, … 6 = xx-large. `px` ist, was sie ergeben. */
export const SIZES: (Choice & { px: number })[] = [
  { label: 'Klein', value: '2', px: 13 },
  { label: 'Normal', value: '3', px: 15 },
  { label: 'Groß', value: '4', px: 18 },
  { label: 'Sehr groß', value: '5', px: 24 },
  { label: 'Riesig', value: '6', px: 32 }
]

/**
 * Mitteltoene: lesbar auf dem weissen Blatt beim Empfaenger (mindestens 4,5:1)
 * und im dunklen Editor, in dem sie geschrieben werden.
 */
export const COLORS: Choice[] = [
  { label: 'Standard', value: DEFAULT_VALUE },
  { label: 'Rot', value: '#d13b3b' },
  { label: 'Orange', value: '#b85c12' },
  { label: 'Gold', value: '#8f7010' },
  { label: 'Grün', value: '#24834a' },
  { label: 'Türkis', value: '#137f86' },
  { label: 'Blau', value: '#2f70d8' },
  { label: 'Violett', value: '#8557dc' },
  { label: 'Pink', value: '#c43d8d' },
  { label: 'Grau', value: '#6f7582' }
]

/** Wie der Text an der Schreibmarke gerade aussieht */
export interface TextFormat {
  bold: boolean
  italic: boolean
  underline: boolean
  strikeThrough: boolean
  insertUnorderedList: boolean
  insertOrderedList: boolean
  font: Choice
  size: Choice
  color: Choice
}

export const PLAIN_FORMAT: TextFormat = {
  bold: false,
  italic: false,
  underline: false,
  strikeThrough: false,
  insertUnorderedList: false,
  insertOrderedList: false,
  font: FONTS[0],
  size: SIZES[1],
  color: COLORS[0]
}

const firstFamily = (value: string): string => value.split(',')[0].replace(/["']/g, '').trim().toLowerCase()

function hex(rgb: string): string {
  const parts = rgb.match(/\d+/g)
  return parts ? `#${parts.slice(0, 3).map((n) => Number(n).toString(16).padStart(2, '0')).join('')}` : ''
}

export function readFormat(): TextFormat {
  const state = (command: string): boolean => document.queryCommandState(command)
  const value = (command: string): string => document.queryCommandValue(command)
  const family = firstFamily(value('fontName'))
  const color = hex(value('foreColor'))
  return {
    bold: state('bold'),
    italic: state('italic'),
    underline: state('underline'),
    strikeThrough: state('strikeThrough'),
    insertUnorderedList: state('insertUnorderedList'),
    insertOrderedList: state('insertOrderedList'),
    font: FONTS.find((f) => firstFamily(f.value) === family) ?? FONTS[0],
    size: SIZES.find((s) => s.value === value('fontSize')) ?? SIZES[1],
    color: COLORS.find((c) => c.value === color) ?? COLORS[0]
  }
}

/** Greift erst, wenn die Schreibmarke im Editor steht. */
export function writeCss(): void {
  document.execCommand('styleWithCSS', false, 'true')
}

/** Eine eingetippte Adresse als Linkziel; null, wenn daraus keins wird. */
export function linkTarget(input: string): string | null {
  const text = input.trim()
  if (!text || /\s/.test(text)) return null
  if (/^[^@/:]+@[^@/:]+\.[^@/:]+$/.test(text)) return `mailto:${text}`
  try {
    const url = new URL(/^(https?:\/\/|mailto:)/i.test(text) ? text : `https://${text}`)
    if (url.protocol === 'mailto:') return url.href
    return url.hostname.includes('.') || url.hostname === 'localhost' ? url.href : null
  } catch {
    return null
  }
}

/** Verlinkt die Auswahl; ohne Auswahl steht die Adresse selbst im Text. */
export function insertLink(input: string, target: string): void {
  if (!window.getSelection()?.isCollapsed) {
    document.execCommand('createLink', false, target)
    return
  }
  const link = document.createElement('a')
  link.href = target
  link.textContent = input.trim()
  document.execCommand('insertHTML', false, link.outerHTML)
}

/**
 * Das HTML zum Speichern und Senden. Chromium legt Listen in den Absatz, in dem
 * sie entstanden; <p><ul> gibt es in HTML aber nicht, beim Empfaenger wuerden
 * daraus leere Absaetze um die Liste. Hier stehen sie neben dem Absatz.
 */
export function editorHtml(editor: HTMLElement): string {
  const copy = editor.cloneNode(true) as HTMLElement
  for (const paragraph of Array.from(copy.querySelectorAll('p'))) {
    if (!paragraph.querySelector(':scope > ul, :scope > ol')) continue
    const parts: Node[] = []
    let open: HTMLElement | null = null
    for (const child of Array.from(paragraph.childNodes)) {
      if (child instanceof HTMLUListElement || child instanceof HTMLOListElement) {
        parts.push(child)
        open = null
        continue
      }
      if (!open) parts.push((open = paragraph.cloneNode(false) as HTMLElement))
      open.append(child)
    }
    paragraph.replaceWith(...parts)
  }
  // "Normal" heisst: so gross wie der Text ohne Angabe. medium waeren feste 16 px.
  // Nur in einem groesseren Umfeld (ein Zitat mit eigener Groesse) braucht es die Angabe.
  for (const element of Array.from(copy.querySelectorAll<HTMLElement>('[style*="font-size: medium"]'))) {
    if (!element.parentElement?.closest('[style*="font-size"], font[size]')) element.style.removeProperty('font-size')
  }
  // Outlook kennt nur die Kurzform.
  for (const element of Array.from(copy.querySelectorAll('[style*="text-decoration-line"]'))) {
    element.setAttribute('style', element.getAttribute('style')!.replace(/text-decoration-line/g, 'text-decoration'))
  }
  return copy.innerHTML
}
