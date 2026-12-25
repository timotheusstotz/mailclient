import { Fragment, useEffect, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import {
  COLORS,
  FONT_GROUPS,
  PLAIN_FORMAT,
  SIZES,
  insertLink,
  linkTarget,
  readFormat,
  writeCss,
  type ListStyle,
  type TextFormat,
  type TextStyle
} from '../../lib/richText'
import { IconCheck, IconChevron, IconClearFormat, IconLink, IconListBullets, IconListNumbers } from '../icons'
import { MenuButton, MenuItem, useMenuClose } from '../reader/Menu'

interface Props {
  editorRef: RefObject<HTMLDivElement | null>
  /** Fuehrt etwas an der Schreibmarke oder an der Auswahl im Text aus, auch wenn der Fokus gerade woanders ist. */
  atCaret: (action: () => void) => void
}

const STYLES: { command: TextStyle; label: string; title: string; glyph: ReactNode }[] = [
  { command: 'bold', label: 'Fett', title: 'Fett (Strg+B)', glyph: <b>F</b> },
  { command: 'italic', label: 'Kursiv', title: 'Kursiv (Strg+I)', glyph: <i>K</i> },
  { command: 'underline', label: 'Unterstrichen', title: 'Unterstrichen (Strg+U)', glyph: <u>U</u> },
  { command: 'strikeThrough', label: 'Durchgestrichen', title: 'Durchgestrichen', glyph: <s>S</s> }
]

const LISTS: { command: ListStyle; label: string; icon: ReactNode }[] = [
  { command: 'insertUnorderedList', label: 'Aufzählung', icon: <IconListBullets /> },
  { command: 'insertOrderedList', label: 'Nummerierte Liste', icon: <IconListNumbers /> }
]

/** Schrift, Groesse, Farbe und Auszeichnung des Texts. Die Knoepfe zeigen, was an der Schreibmarke gilt. */
export function FormatBar({ editorRef, atCaret }: Props) {
  const [format, setFormat] = useState<TextFormat>(PLAIN_FORMAT)

  useEffect(() => {
    const update = (): void => {
      const range = window.getSelection()?.rangeCount ? window.getSelection()!.getRangeAt(0) : null
      if (!range || !editorRef.current?.contains(range.commonAncestorContainer)) return
      writeCss()
      setFormat(readFormat())
    }
    const editor = editorRef.current
    document.addEventListener('selectionchange', update)
    // Strg+B ohne Auswahl aendert die Schreibmarke nicht, nur, was als Naechstes kommt.
    editor?.addEventListener('keyup', update)
    return () => {
      document.removeEventListener('selectionchange', update)
      editor?.removeEventListener('keyup', update)
    }
  }, [editorRef])

  const run = (action: () => void): void =>
    atCaret(() => {
      writeCss()
      action()
      setFormat(readFormat())
    })

  const toggle = (command: TextStyle | ListStyle, label: string, title: string, content: ReactNode): ReactNode => (
    <button
      key={command}
      type="button"
      className="fb-b"
      aria-label={label}
      aria-pressed={format[command]}
      title={title}
      onClick={() => run(() => document.execCommand(command))}
    >
      {content}
    </button>
  )

  return (
    <div
      className="fb"
      role="toolbar"
      aria-label="Text formatieren"
      // Ein Klick auf die Leiste laesst Fokus und Auswahl im Text. Das Linkfeld braucht ihn selbst.
      onMouseDown={(event) => {
        if (!(event.target instanceof HTMLInputElement)) event.preventDefault()
      }}
    >
      <MenuButton
        label={`Schriftart: ${format.font.label}`}
        title="Schriftart"
        className="fb-b fb-pick fb-pick--font"
        menuLabel="Schriftart"
        menuClassName="rv-menu rv-menu--start fb-menu"
        menu={() => (
          <div className="rv-menu-scroll">
            {FONT_GROUPS.map(({ title, fonts }) => (
              <Fragment key={title}>
                <div className="rv-menu-title">{title}</div>
                {fonts.map((font) => (
                  <MenuItem
                    key={font.label}
                    icon={<Mark on={font === format.font} />}
                    onSelect={() => run(() => document.execCommand('fontName', false, font.value))}
                  >
                    <span style={{ fontFamily: font.value }}>{font.label}</span>
                  </MenuItem>
                ))}
              </Fragment>
            ))}
          </div>
        )}
      >
        <span className="fb-pick-lb">{format.font.label}</span>
        <IconChevron size={14} />
      </MenuButton>
      <MenuButton
        label={`Schriftgröße: ${format.size.label}`}
        title="Schriftgröße"
        className="fb-b fb-pick fb-pick--size"
        menuLabel="Schriftgröße"
        menuClassName="rv-menu rv-menu--start fb-menu fb-menu--size"
        menu={() =>
          SIZES.map((size) => (
            <MenuItem key={size.value} icon={<Mark on={size === format.size} />} onSelect={() => run(() => document.execCommand('fontSize', false, size.value))}>
              <span style={{ fontSize: size.px }}>{size.label}</span>
            </MenuItem>
          ))
        }
      >
        <span className="fb-pick-lb">{format.size.label}</span>
        <IconChevron size={14} />
      </MenuButton>
      <span className="fb-sep" aria-hidden="true" />
      {STYLES.map(({ command, label, title, glyph }) => toggle(command, label, title, <span className="fb-glyph">{glyph}</span>))}
      <MenuButton
        label={`Textfarbe: ${format.color.label}`}
        title="Textfarbe"
        className="fb-b fb-color"
        menuLabel="Textfarbe"
        menuClassName="rv-menu rv-menu--start fb-menu--color"
        menu={() => <Swatches active={format.color.label} onPick={(value) => run(() => document.execCommand('foreColor', false, value))} />}
      >
        <span className="fb-glyph fb-a" style={{ '--c': swatch(format.color.value) } as CSSProperties}>
          A
        </span>
        <IconChevron size={12} />
      </MenuButton>
      <span className="fb-sep" aria-hidden="true" />
      {LISTS.map(({ command, label, icon }) => toggle(command, label, label, icon))}
      <MenuButton
        label="Link"
        title="Link einfügen"
        className="fb-b"
        menuLabel="Link einfügen"
        menuClassName="rv-menu rv-menu--start fb-menu--link"
        menu={() => <LinkField onPick={(text, target) => run(() => insertLink(text, target))} />}
      >
        <IconLink />
      </MenuButton>
      <span className="fb-sep" aria-hidden="true" />
      <button
        type="button"
        className="fb-b"
        aria-label="Formatierung entfernen"
        title="Formatierung entfernen"
        onClick={() => run(() => document.execCommand('removeFormat'))}
      >
        <IconClearFormat />
      </button>
    </div>
  )
}

/** Haken vor dem, was gerade gilt; sonst haelt der Platz die Zeilen buendig. */
function Mark({ on }: { on: boolean }) {
  return <span className="fb-mark">{on && <IconCheck size={14} />}</span>
}

const swatch = (value: string): string => (value === COLORS[0].value ? 'var(--ink)' : value)

function Swatches({ active, onPick }: { active: string; onPick: (value: string) => void }) {
  const close = useMenuClose()
  return COLORS.map((color) => (
    <button
      key={color.label}
      type="button"
      role="menuitem"
      tabIndex={-1}
      className="fb-sw"
      style={{ '--c': swatch(color.value) } as CSSProperties}
      aria-label={color.label}
      aria-current={color.label === active || undefined}
      title={color.label}
      onClick={() => {
        close()
        onPick(color.value)
      }}
    />
  ))
}

function LinkField({ onPick }: { onPick: (text: string, target: string) => void }) {
  const close = useMenuClose()
  const [text, setText] = useState('')
  const [invalid, setInvalid] = useState(false)
  const submit = (): void => {
    const target = linkTarget(text)
    if (!target) {
      setInvalid(true)
      return
    }
    close()
    onPick(text, target)
  }
  return (
    <>
      <div className="fb-link">
        <label className="rv-menu-search">
          <IconLink size={14} />
          <input
            data-autofocus
            aria-label="Adresse des Links"
            aria-invalid={invalid || undefined}
            placeholder="beispiel.de"
            value={text}
            onChange={(event) => {
              setText(event.target.value)
              setInvalid(false)
            }}
            onKeyDown={(event) => {
              if (event.key !== 'Enter') return
              event.preventDefault()
              submit()
            }}
          />
        </label>
        <button type="button" className="rv-btn rv-btn--s rv-btn--primary" onClick={submit}>
          Einfügen
        </button>
      </div>
      {invalid && (
        <p className="fb-link-err" role="alert">
          Das ist keine Webadresse.
        </p>
      )}
    </>
  )
}
