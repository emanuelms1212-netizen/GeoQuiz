import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react'
import { createPainter } from './painter'
import { createViewport } from './viewport'
import { CONTINENT_BOX, homeView, maxScale, resolveTap, viewFor, viewForCountry } from './model'
import { calmMotion } from '../lib/settings'

const NOTHING = [], NONE = new Set()

/**
 * The world map.
 *   states  { FR: 'target' | 'selected' | 'correct' | 'wrong' | 'done' | 'missed' | … }
 *   labels  [{ id, text, tone, below }]
 *   focus   { key, country | continent | box | null, wide }: the camera moves when `key` changes. wide: start from the whole world even on one continent
 *   area    the continent being played: the camera starts there, the rest of the world is dark and cannot be chosen
 *   also    ids of territories that are colored and can be chosen like countries
 *   onPick  (id) a country was chosen, never called for a pan, a pinch or an unclear tap
 *   onOther ('closer' | 'land' | 'sea', shape)
 */
const WorldMap = forwardRef(function WorldMap({ model, continentOf, states, also = NONE, labels = NOTHING, focus, area = null, whole = 'the whole world', onPick, onOther, controls = true, describe, children }, ref) {
  const box = useRef(null), canvas = useRef(null), live = useRef({}), api = useRef(null)
  const [cross, setCross] = useState(false)
  const only = area ? id => continentOf(id) === area : null, wide = !area || !!focus?.wide
  live.current = { ...live.current, onPick, onOther, also, only, start: wide ? null : area }

  function aim(f, ms) {
    const { vp } = api.current, [w, h] = vp.size
    vp.flyTo(f?.country ? viewForCountry(model, f.country, w, h) : f?.continent ? viewFor(model, CONTINENT_BOX[f.continent], w, h, { pad: 1 }) : f?.box ? viewFor(model, f.box, w, h, { pad: 0.9 }) : live.current.start ? viewFor(model, CONTINENT_BOX[live.current.start], w, h, { pad: 1 }) : homeView(model, w, h), ms)
  }
  function choose(x, y, touch) {
    const { vp } = api.current, { onPick, onOther } = live.current
    if (!onPick) return
    const s = vp.view.s, r = resolveTap(model, x, y, s, { touch, canZoom: s < maxScale() * 0.98, also: live.current.also, only: live.current.only })
    if (r.type === 'pick') return onPick(r.id)
    if (r.type === 'closer') vp.flyTo({ x, y, s: Math.max(s * 3, 1.6) }, 380)
    onOther?.(r.type, r.shape)
  }

  useLayoutEffect(() => {
    const el = canvas.current, painter = createPainter(el, model, continentOf, { calm: calmMotion })
    const vp = createViewport(el, {
      model, calm: calmMotion, onChange: painter.setView,
      onTap: (x, y, touch) => choose(x, y, touch),
      onHover: (x, y) => {
        if (!live.current.onPick || x == null) { painter.setHover(null); el.style.cursor = ''; return }
        const r = resolveTap(model, x, y, vp.view.s, { touch: false, canZoom: false, also: live.current.also, only: live.current.only })
        painter.setHover(r.type === 'pick' ? r.id : null); el.style.cursor = r.type === 'pick' ? 'pointer' : ''
      },
    })
    painter.setArea(area)
    api.current = { painter, vp }; el.geo = { model, vp, resolveTap }
    let first = true
    const fit = () => {
      const r = box.current.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return
      vp.resize(r.width, r.height); painter.resize(r.width, r.height)
      if (first || !vp.touched) aim(live.current.focus, 0)
      first = false
    }
    const watch = new ResizeObserver(fit); watch.observe(box.current); fit()
    const wake = () => { if (!document.hidden) painter.ask() }
    document.addEventListener('visibilitychange', wake)
    document.fonts?.ready.then(painter.ask)
    return () => { watch.disconnect(); document.removeEventListener('visibilitychange', wake); vp.destroy(); painter.destroy() }
  }, [model]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { api.current.painter.setArea(area) }, [area, model])
  useEffect(() => { api.current.painter.setStates(states || {}) }, [states, model])
  useEffect(() => { api.current.painter.setExtra(also) }, [also, model])
  useEffect(() => { api.current.painter.setLabels(labels) }, [labels, model])
  const seen = useRef(focus?.key)
  useEffect(() => {
    live.current.focus = focus
    if (seen.current === focus?.key) return
    seen.current = focus?.key; api.current.vp.forget(); aim(focus, focus?.ms ?? 750)
  }, [focus?.key]) // eslint-disable-line react-hooks/exhaustive-deps
  live.current.focus = focus
  if (!onPick && api.current) api.current.painter.setHover(null)

  useImperativeHandle(ref, () => ({ goTo: id => aim({ country: id }, 700), home: () => aim(null, 600) }))

  function key(e) {
    const { vp } = api.current, step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
    if (step) vp.pan(...step)
    else if (e.key === '+' || e.key === '=') vp.zoomBy(1.6)
    else if (e.key === '-') vp.zoomBy(1 / 1.6)
    else if (e.key === '0') aim(null, 500)
    else if ((e.key === 'Enter' || e.key === ' ') && onPick) choose(vp.view.x, vp.view.y, false)
    else return
    e.preventDefault(); e.stopPropagation(); setCross(true)
  }

  return (
    <div className="map" ref={box}>
      <canvas ref={canvas} tabIndex={0} role="application" aria-label={describe || 'World map. Arrow keys move, plus and minus zoom, Enter chooses the country in the center.'}
        onKeyDown={key} onBlur={() => setCross(false)} onPointerDown={() => setCross(false)} />
      {cross && <span className="map-cross" aria-hidden="true" />}
      {controls && (
        <div className="map-tools">
          <button type="button" onClick={() => api.current.vp.zoomBy(2)} aria-label="Zoom in">+</button>
          <button type="button" onClick={() => api.current.vp.zoomBy(0.5)} aria-label="Zoom out">−</button>
          <button type="button" onClick={() => aim(null, 600)} aria-label={`Show ${wide ? whole : `all of ${area}`}`}><svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg></button>
        </div>
      )}
      {children}
    </div>
  )
})
export default WorldMap

/** A magnified outline of a country that is too small to see at map scale. */
export function Lens({ model, id, tone = 'target' }) {
  const l = model.lens[id]; if (!l) return null
  // atolls are rims of land a few hundred meters wide: draw them bolder or there is nothing to see
  const area = l.rings.reduce((sum, r) => { let a = 0; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) a += r[j] * r[i + 1] - r[i] * r[j + 1]; return sum + Math.abs(a / 2) }, 0), thin = area < l.w * l.h * 0.04
  const d = l.rings.map(r => { let s = `M${r[0]} ${r[1]}`; for (let i = 2; i < r.length; i += 2) s += `L${r[i]} ${r[i + 1]}`; return s + 'Z' }).join('')
  return (
    <figure className={`lens is-${tone}${thin ? ' is-thin' : ''}`}>
      <svg viewBox={`-8 -8 ${l.w + 16} ${l.h + 16}`} aria-hidden="true"><path d={d} /></svg>
      <figcaption>Enlarged</figcaption>
    </figure>
  )
}
