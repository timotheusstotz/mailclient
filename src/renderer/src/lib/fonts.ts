/*
  Mitgelieferte Schriften fuer Mails, alle unter der SIL Open Font License
  (Lizenztexte daneben in assets/fonts). Apples eigene Schriften duerfen nicht
  beiliegen; auf Apple-Geraeten stehen sie deshalb nur als erste Wahl im Stapel
  (siehe richText.ts).

  Die Regeln braucht die Oberflaeche und jedes Mail-Dokument fuer sich: ein
  iframe erbt keine Schriften.
*/

const files = import.meta.glob<string>('../assets/fonts/*.woff2', { eager: true, query: '?url', import: 'default' })

const FAMILIES: Record<string, { name: string; weight: string }> = {
  inter: { name: 'Inter', weight: '100 900' },
  geist: { name: 'Geist', weight: '100 900' },
  'plus-jakarta-sans': { name: 'Plus Jakarta Sans', weight: '200 800' },
  newsreader: { name: 'Newsreader', weight: '200 800' },
  'jetbrains-mono': { name: 'JetBrains Mono', weight: '100 800' },
  'geist-mono': { name: 'Geist Mono', weight: '100 900' }
}

const RANGES: Record<string, string> = {
  latin:
    'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
  'latin-ext':
    'U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF'
}

export const FONT_FACES = Object.entries(files)
  .map(([file, url]) => {
    const [, id, range, style] = /([a-z-]+?)-(latin(?:-ext)?)-wght-(normal|italic)\.woff2$/.exec(file)!
    const { name, weight } = FAMILIES[id]
    const src = new URL(url, document.baseURI).href
    return `@font-face { font-family: '${name}'; font-style: ${style}; font-weight: ${weight}; font-display: swap; src: url('${src}') format('woff2'); unicode-range: ${RANGES[range]}; }`
  })
  .join('\n')

export function installFonts(): void {
  const style = document.createElement('style')
  style.textContent = FONT_FACES
  document.head.append(style)
}
