import { useCallback, useEffect, useRef, useState } from 'react'
import * as R from './round.js'
import { isState } from './states.js'
import * as Review from '../lib/review.js'
import { getHistory, recordAnswer } from '../lib/progress.js'
import { recordResult } from '../utils/questionSelector.js'
import { play } from '../lib/sound.js'
import { remove, write } from '../lib/store.js'
import { flagUrl } from '../parts/flagUrl.js'

export const SAVED = 'geoQuizRound', SAVED_MATCH = 'geoQuizMatch'
const slotOf = r => (r.review ? null : r.match ? SAVED_MATCH : SAVED)
const keep = r => { const k = slotOf(r); if (k) r.phase === 'over' ? remove(k) : write(k, r) }
const GUARD_MS = 220      // ignore a tap that was meant for the previous screen

const warm = q => {
  if (!q) return
  const urls = q.mode === 'landmark' ? [q.img] : q.mode === 'population' ? q.sides.map(s => flagUrl(s.id)) : ['flag', 'capital'].includes(q.mode) ? [flagUrl(q.country)] : q.mode === 'territory' && ['flag', 'capital'].includes(q.kind) ? [flagUrl(q.place)] : []
  for (const u of urls) if (u) new Image().src = u
}

/** How sure an answer was, from the time it took. Typing and searching the map take longer than tapping a choice. */
const paceOf = (q, ms) => { const base = q.typed || q.mode === 'find' ? 8000 : 4000; return ms < base ? 'quick' : ms > base * 3 ? 'slow' : 'normal' }

/** Runs one round: keeps score, saves everything, and never lets one question count twice. */
export function useRound(data, first) {
  const [round, setRound] = useState(first)
  const ref = useRef(round), after = useRef(null), shown = useRef(performance.now()), notes = useRef({}), began = useRef(first.ms), last = useRef(0), runs = useRef(false)
  const commit = useCallback(r => { ref.current = r; setRound(r); keep(r) }, [])

  const submit = useCallback(given => {
    let r = ref.current
    if (r.phase !== 'ask' || performance.now() - shown.current < GUARD_MS) return false
    // the clock ticks ten times a second: add what has passed since the last tick, so a time is exact
    if (runs.current && r.left === null) r = R.tick(r, sinceTick())
    const n = R.answer(r, given, data), q = r.q, right = n.right
    // two people sharing one device: neither one's answers belong in the owner's progress
    const shared = r.match?.kind === 'pass'
    const place = q.country || (isState(q.id) ? undefined : q.place), how = r.review ? { pace: paceOf(q, r.ms - began.current), ease: Review.startEase(getHistory()[q.mode]) } : null
    const { first: isNew } = shared ? { first: false } : recordAnswer({ mode: q.mode, right, country: place, run: n.streak, ms: n.times.at(-1), level: r.review || r.match ? null : q.level })
    if (!shared) recordResult(q.id, right, q.mode)
    if (shared) { /* nothing to review */ } else if (r.review) notes.current.review = Review.answer(Review.keyOf(q.mode, q.id), right, Date.now(), how)
    else if (!right) Review.add({ mode: q.mode, id: q.id, q: q.q, c: q.c })
    play(right ? 'right' : 'wrong', { run: shared ? 1 : n.streak })
    try { navigator.vibrate?.(right ? 12 : [22, 40, 22]) } catch { /* not allowed here */ }
    commit(isNew ? { ...n, found: [...n.found, place] } : n)
    after.current = R.next(ref.current, data); warm(after.current.q)
    return true
  }, [data, commit])

  const sinceTick = () => { const now = performance.now(), ms = Math.min(400, Math.max(0, now - Math.max(last.current, shown.current))); last.current = now; return ms }

  const advance = useCallback(() => {
    if (ref.current.phase !== 'told') return
    const n = after.current || R.next(ref.current, data); after.current = null
    shown.current = performance.now(); began.current = n.ms; commit(n)
  }, [data, commit])

  const finish = useCallback(() => commit(R.finish(ref.current)), [commit])

  // The clock only runs while a question is on screen and the page is visible.
  const clock = useCallback(ready => {
    last.current = performance.now(); runs.current = ready
    const id = setInterval(() => {
      const ms = sinceTick()
      if (!ready || document.hidden || ref.current.phase !== 'ask') return
      const n = R.tick(ref.current, ms), low = n.left !== null && n.left < 5000 && Math.ceil(n.left / 1000) !== Math.ceil(ref.current.left / 1000)
      if (n.phase === 'over') commit(n); else { ref.current = n; if (low) play('tick') }
    }, 100)
    return () => { clearInterval(id); runs.current = false }
  }, [commit])
  useEffect(() => {
    if (ref.current.phase !== 'over') keep(ref.current)     // so a refresh on question one keeps question one
    const hold = () => { if (ref.current.phase !== 'over') keep(ref.current) }
    document.addEventListener('visibilitychange', hold); window.addEventListener('pagehide', hold)
    return () => { document.removeEventListener('visibilitychange', hold); window.removeEventListener('pagehide', hold) }
  }, [])

  return { round, submit, advance, finish, clock, notes: notes.current, live: ref }
}
