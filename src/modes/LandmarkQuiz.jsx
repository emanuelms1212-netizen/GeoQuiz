import { useEffect, useState } from 'react'

/** The photo is the question. The name stays hidden, unless there is no photo to show. */
export default function LandmarkQuiz({ q, told, onReady }) {
  const [state, setState] = useState('loading')
  useEffect(() => {
    setState('loading')
    // a slow connection should not stop the game
    const slow = setTimeout(() => setState(s => (s === 'loading' ? 'slow' : s)), 6000)
    return () => clearTimeout(slow)
  }, [q.id])
  useEffect(() => { if (state !== 'loading') onReady() }, [state, onReady])
  const plain = state === 'failed' || state === 'slow'
  return (
    <div className={`st-landmark is-${state}`}>
      {state !== 'failed' && <img key={q.id} src={q.img} alt={told ? q.name : 'The landmark to identify'} onLoad={() => setState('ready')} onError={() => setState('failed')} draggable="false" />}
      {state === 'loading' && <span className="loader" role="status" aria-label="Loading the photo" />}
      {plain && <p className="no-photo"><small>{state === 'slow' ? 'The photo is taking a while.' : 'The photo could not be loaded.'}</small><b>{q.name}</b></p>}
      <div className="caption">
        {told ? <><b>{q.name}</b><a href={`https://en.wikipedia.org/wiki/${encodeURIComponent(q.wiki)}`} target="_blank" rel="noreferrer">Photo: Wikipedia</a></> : <span>Which country is this in?</span>}
      </div>
    </div>
  )
}
