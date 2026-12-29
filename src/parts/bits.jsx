import { useEffect, useRef } from 'react'
/** How far through the round you are: the bar from Road to Ruin. */
export function Pips({ marks, total, at }) {
  if (!total) return null
  // too many for separate marks: one bar
  if (total > 24) return <div className="pips is-bar" role="img" aria-label={`Question ${Math.min(at + 1, total)} of ${total}`}><i><u style={{ width: `${marks.length / total * 100}%` }} /></i></div>
  return <div className="pips" role="img" aria-label={`Question ${Math.min(at + 1, total)} of ${total}`}>{Array.from({ length: total }, (_, i) => <i key={i} className={marks[i] || (i === at ? 'cur' : '')} />)}</div>
}
export function Segmented({ label, options, value, onChange }) {
  return (
    <div className="seg" role="radiogroup" aria-label={label}>
      {options.map(o => <button type="button" key={o.id} role="radio" aria-checked={value === o.id} className={value === o.id ? 'on' : ''} onClick={() => onChange(o.id)}>{o.name}</button>)}
    </div>
  )
}
/** Something most people can leave alone: one quiet line that says how it is set, and opens to explain itself. */
export function More({ title, value, children }) {
  return <details className="more"><summary><span>{title}</span><b>{value}</b><svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M5 7.500l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg></summary><div>{children}</div></details>
}
export function Stamp({ stamp, earned, fresh }) {
  return <div className={`stamp${earned ? '' : ' is-blank'}${fresh ? ' is-fresh' : ''}`}><span className="stamp-ink" aria-hidden="true"><b>{stamp.mark}</b></span><strong>{stamp.name}</strong><small>{stamp.text}</small></div>
}
/** Counts up to a number once, then stays put. */
export function CountUp({ to, format = n => Math.round(n), ms = 700, calm }) {
  const el = useRef(null)
  useEffect(() => {
    if (calm) { el.current.textContent = format(to); return }
    let raf, t0 = performance.now()
    const step = now => { const t = Math.min(1, (now - t0) / ms); if (el.current) el.current.textContent = format(to * (1 - (1 - t) ** 3)); if (t < 1) raf = requestAnimationFrame(step) }
    raf = requestAnimationFrame(step); return () => cancelAnimationFrame(raf)
  }, [to]) // eslint-disable-line react-hooks/exhaustive-deps
  return <span ref={el}>{format(calm ? to : 0)}</span>
}
export function Trouble({ title, text, onRetry, onHome }) {
  return <div className="trouble" role="alert"><h2>{title}</h2><p>{text}</p><div>{onRetry && <button type="button" className="btn btn-main" onClick={onRetry}>Try again</button>}{onHome && <button type="button" className="btn" onClick={onHome}>Back to games</button>}</div></div>
}
