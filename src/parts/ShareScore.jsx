import { useEffect, useMemo, useRef, useState } from 'react'
import { summary } from '../game/share.js'
import { drawCard } from './shareCard.js'

/** Sends a finished round to someone: straight to the share sheet on a phone, a small panel with the picture elsewhere. */
export default function ShareScore({ round, main }) {
  const s = useMemo(() => summary(round), [round]), panel = useRef(null)
  const [file, setFile] = useState(null), [src, setSrc] = useState(''), [open, setOpen] = useState(false), [note, setNote] = useState('')
  // drawn ahead of time: a phone only opens its share sheet right after a tap
  useEffect(() => {
    let url = '', gone = false
    drawCard(s).then(blob => { if (gone || !blob) return; url = URL.createObjectURL(blob); setSrc(url); setFile(new File([blob], 'geoquiz-score.png', { type: 'image/png' })) }).catch(() => { /* the words can still be sent */ })
    return () => { gone = true; if (url) URL.revokeObjectURL(url) }
  }, [s])
  useEffect(() => { if (open) panel.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) }, [open, src])
  const sheet = async () => {
    const both = file && navigator.canShare?.({ files: [file] }) ? { text: s.text, files: [file] } : { text: s.text }
    try { await navigator.share(both) } catch (e) { if (e?.name !== 'AbortError') { setOpen(true); setNote('Sharing did not open. You can copy the text instead.') } }
  }
  const copy = async () => { try { await navigator.clipboard.writeText(s.text); setNote('Copied. Paste it anywhere.') } catch { setNote('Copying is blocked here. Select the text above instead.') } }
  const tap = () => (navigator.share && matchMedia('(pointer: coarse)').matches ? sheet() : setOpen(o => !o))
  return (
    <>
      <button type="button" className={`btn${main ? ' btn-main' : ''}`} aria-expanded={open} onClick={tap}>Share score</button>
      {open && (
        <div className="share-panel" ref={panel}>
          {src && <img src={src} alt="Your score as a picture" width="1080" height="1350" />}
          <pre>{s.text}</pre>
          <div>
            {navigator.share && <button type="button" className="btn btn-main" onClick={sheet}>Share</button>}
            <button type="button" className={`btn${navigator.share ? '' : ' btn-main'}`} onClick={copy}>Copy text</button>
            {src && <a className="btn" href={src} download="geoquiz-score.png">Save picture</a>}
          </div>
          <p className="dim" role="status">{note}</p>
        </div>
      )}
    </>
  )
}
