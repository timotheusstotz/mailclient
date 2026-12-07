import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { Attachment, MessageSummary } from '@shared/types'
import { fileSize } from '../../lib/format'
import { EASE, reduced } from '../../lib/motion'
import { IconClose, IconDownload, IconExternal, IconSpinner } from '../icons'
import { fileKind } from './Attachments'

/*
  Vorschau eines Anhangs in der App (docs/design/anhang-vorschau/main.html):
  PDF und Bilder zeigt Chromium selbst, im Rahmen der Mail-Fenster ueber dem
  ganzen Fenster. Sie waechst aus der Kachel auf und schrumpft beim Schliessen
  dorthin zurueck. Alles andere geht an das Programm, das Windows vorschlaegt.
*/

const OPEN_MS = 280
const CLOSE_MS = 240
const FADE_MS = 120

interface Preview {
  message: MessageSummary
  attachment: Attachment
  /** Die Kachel, aus der sie aufgeht und in die sie zurueckkehrt */
  tile: HTMLElement
}

let current: Preview | null = null
const listeners = new Set<() => void>()

function setCurrent(next: Preview | null): void {
  current = next
  for (const listener of listeners) listener()
}

/** Zeigt die App diesen Anhang selbst? PDF und gaengige Bilder; SVG nicht, es kann Skripte tragen. */
export function canPreview(attachment: Attachment): boolean {
  const type = attachment.contentType.toLowerCase()
  const ext = /\.([a-z0-9]+)$/i.exec(attachment.filename)?.[1]?.toLowerCase()
  if (type === 'application/pdf' || ext === 'pdf') return true
  return ['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/bmp'].includes(type)
}

export function openPreview(message: MessageSummary, attachment: Attachment, tile: HTMLElement): void {
  setCurrent({ message, attachment, tile })
}

/** Die Vorschau, einmal in der App eingehaengt. */
export function AttachmentPreview() {
  const preview = useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => current
  )
  if (!preview) return null
  return <PreviewWindow key={`${preview.message.id}|${preview.attachment.partId}`} preview={preview} />
}

function PreviewWindow({ preview }: { preview: Preview }) {
  const { message, attachment, tile } = preview
  const { accountId, folder, uid } = message
  const { partId, filename } = attachment
  const isPdf = fileKind(filename, attachment.contentType).tone === 'pdf'
  const [url, setUrl] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const [closing, setClosing] = useState(false)
  const frameRef = useRef<HTMLElement>(null)
  const scrimRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let alive = true
    let made: string | null = null
    void window.api.attachments.read(accountId, folder, uid, partId).then(
      (result) => {
        if (!alive) return
        if (!result) return setFailed(true)
        made = URL.createObjectURL(new Blob([result.data as Uint8Array<ArrayBuffer>], { type: isPdf ? 'application/pdf' : result.contentType }))
        setUrl(made)
      },
      () => alive && setFailed(true)
    )
    return () => {
      alive = false
      if (made) URL.revokeObjectURL(made)
    }
  }, [accountId, folder, uid, partId, isPdf])

  // Aufgehen: der Rahmen startet in der Lage der Kachel (FLIP), der Schleier blendet ein.
  useLayoutEffect(() => {
    const frame = frameRef.current
    const scrim = scrimRef.current
    if (!frame || !scrim) return
    if (reduced()) {
      frame.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FADE_MS, easing: 'linear' })
      scrim.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FADE_MS, easing: 'linear' })
      return
    }
    frame.animate([{ transform: fromTile(frame, tile) }, { transform: 'none' }], { duration: OPEN_MS, easing: EASE })
    // Der Inhalt kommt erst, wenn der Rahmen schon fast steht; gestaucht saehe er verzerrt aus.
    for (const child of Array.from(frame.children)) {
      child.animate([{ opacity: 0 }, { opacity: 0, offset: 0.3 }, { opacity: 1 }], { duration: OPEN_MS, easing: 'linear' })
    }
    scrim.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'linear' })
    frame.focus()
  }, [tile])

  const close = (): void => {
    if (closing) return
    setClosing(true)
    const frame = frameRef.current
    const scrim = scrimRef.current
    const done = (): void => {
      setCurrent(null)
      const opener = tile.querySelector<HTMLElement>('.rv-tile-open')
      if (opener?.isConnected) opener.focus()
    }
    if (!frame || !scrim) return done()
    const fast = reduced() || !tile.isConnected
    const duration = fast ? FADE_MS : CLOSE_MS
    const animations = fast
      ? [frame.animate([{ opacity: 1 }, { opacity: 0 }], { duration, easing: 'linear', fill: 'forwards' })]
      : [
          frame.animate([{ transform: 'none' }, { transform: fromTile(frame, tile) }], { duration, easing: EASE, fill: 'forwards' }),
          ...Array.from(frame.children).map((child) =>
            child.animate([{ opacity: 1 }, { opacity: 0, offset: 0.35 }, { opacity: 0 }], { duration, easing: 'linear', fill: 'forwards' })
          ),
          frame.animate([{ opacity: 1 }, { opacity: 1, offset: 0.66 }, { opacity: 0 }], { duration, easing: 'linear', fill: 'forwards' })
        ]
    scrim.animate([{ opacity: 1 }, { opacity: 0 }], { duration, easing: 'linear', fill: 'forwards' })
    // Ein unsichtbares Fenster zeichnet nicht, dort enden Animationen nie: der Zeitgeber ist das Netz.
    const timer = window.setTimeout(done, duration + 100)
    void Promise.all(animations.map((a) => a.finished)).then(() => {
      window.clearTimeout(timer)
      done()
    }, done)
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      close()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  })

  const kind = fileKind(filename, attachment.contentType)
  return (
    <>
      <div ref={scrimRef} className="scrim av-scrim" data-on="" aria-hidden="true" onMouseDown={close} />
      <section
        ref={frameRef}
        className="cw av"
        role="dialog"
        aria-modal="true"
        aria-label={`Vorschau: ${filename}`}
        tabIndex={-1}
        data-closing={closing ? '' : undefined}
      >
        <header className="cw-head">
          <span className={`rv-thumb rv-thumb--${kind.tone} av-kind`} aria-hidden="true">
            {kind.label}
          </span>
          <h2 className="cw-title">
            {filename} <span className="av-size">· {fileSize(attachment.size)}</span>
          </h2>
          <button
            type="button"
            className="rv-btn"
            onClick={() => void window.api.attachments.open(accountId, folder, uid, partId, filename)}
          >
            <IconExternal />
            Mit Standard-App öffnen
          </button>
          <button
            type="button"
            className="rv-btn rv-btn--icon"
            aria-label="Speichern"
            title="Speichern"
            onClick={() => void window.api.attachments.save(accountId, folder, uid, partId, filename)}
          >
            <IconDownload />
          </button>
          <span className="cw-sep" aria-hidden="true" />
          <button type="button" className="rv-btn rv-btn--icon" aria-label="Schließen" title="Schließen (Esc)" onClick={close}>
            <IconClose />
          </button>
        </header>
        <div className={`av-body${isPdf ? ' av-body--pdf' : ''}`}>
          {failed ? (
            <p className="av-note">Anhang konnte nicht geladen werden.</p>
          ) : !url ? (
            <p className="av-note" role="status">
              <IconSpinner /> Wird geladen …
            </p>
          ) : isPdf ? (
            <iframe className="av-pdf" src={url} title={filename} />
          ) : (
            <img className="av-img" src={url} alt={filename} draggable={false} />
          )}
        </div>
      </section>
    </>
  )
}

/** Verschiebung und Groesse, mit der der Rahmen genau auf der Kachel liegt. */
function fromTile(frame: HTMLElement, tile: HTMLElement): string {
  const to = frame.getBoundingClientRect()
  const from = tile.getBoundingClientRect()
  if (!from.width || !to.width) return 'scale(0.96)'
  const sx = from.width / to.width
  const sy = from.height / to.height
  return `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${sx}, ${sy})`
}
