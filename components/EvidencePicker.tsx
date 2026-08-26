'use client'

import { useParams } from 'next/navigation'
import { useRef, useState } from 'react'
import { isLang, strings, type Lang } from '@/lib/i18n'

/**
 * File picker with local previews.
 *
 * The preview is drawn from a blob: URL purely so the reporter can confirm they
 * picked the right photo. Nothing here is a security control: the accept filter
 * and the size check are conveniences, and the server re-sniffs magic bytes and
 * re-encodes every file regardless of what this component allowed through.
 */

const MAX = 12
const MAX_BYTES = 12 * 1024 * 1024

export default function EvidencePicker({ name = 'evidence' }: { name?: string }) {
  const raw = String(useParams()?.lang ?? 'bn')
  const lang: Lang = isLang(raw) ? raw : 'bn'
  const s = strings(lang)
  const input = useRef<HTMLInputElement>(null)
  const [files, setFiles] = useState<File[]>([])
  const [note, setNote] = useState<string | null>(null)

  function sync(list: FileList | null) {
    if (!list) return
    const picked = [...list]
    const tooBig = picked.filter(f => f.size > MAX_BYTES)
    const ok = picked.filter(f => f.size <= MAX_BYTES).slice(0, MAX)
    setFiles(ok)
    setNote(
      tooBig.length ? s.ev.tooBig(String(tooBig.length))
        : picked.length > MAX ? s.ev.tooMany(String(MAX))
        : null,
    )
    // Rebuild the input's own FileList so the form submits exactly what is shown.
    if (input.current) {
      const dt = new DataTransfer()
      ok.forEach(f => dt.items.add(f))
      input.current.files = dt.files
    }
  }

  function remove(i: number) {
    const next = files.filter((_, k) => k !== i)
    setFiles(next)
    if (input.current) {
      const dt = new DataTransfer()
      next.forEach(f => dt.items.add(f))
      input.current.files = dt.files
    }
  }

  return (
    <div>
      <label className="flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-line px-6 py-8 text-center transition hover:border-brand">
        <input
          ref={input} type="file" name={name} multiple
          accept="image/jpeg,image/png,image/webp,image/heic,image/heif,application/pdf"
          className="sr-only"
          onChange={e => sync(e.target.files)}
        />
        <span className="text-sm font-medium text-ink">{s.ev.addFiles}</span>
        <span className="mt-1 text-xs text-ink-mute">{s.ev.addFilesHint(String(MAX))}</span>
      </label>

      {note && <p className="mt-2 mb-0 text-xs text-brand">{note}</p>}

      {files.length > 0 && (
        <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
          {files.map((f, i) => (
            <li key={`${f.name}-${i}`} className="relative overflow-hidden rounded-md border border-line">
              {f.type.startsWith('image/') ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={URL.createObjectURL(f)} alt="" className="h-24 w-full object-cover" />
              ) : (
                <div className="flex h-24 w-full items-center justify-center bg-paper-dim text-xs text-ink-mute">PDF</div>
              )}
              <button
                type="button" onClick={() => remove(i)}
                aria-label={s.ev.remove}
                className="absolute top-1 right-1 rounded-full bg-ink/75 px-2 py-0.5 text-xs text-white"
              >×</button>
              <span className="block truncate px-1.5 py-1 text-[10px] text-ink-mute">{f.name}</span>
            </li>
          ))}
        </ul>
      )}

      <p className="mt-3 mb-0 text-xs leading-relaxed text-ink-mute">{s.ev.stripNote}</p>
    </div>
  )
}
