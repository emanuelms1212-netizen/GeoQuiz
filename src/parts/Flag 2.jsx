/** Drawn flags instead of flag emoji: Windows shows emoji flags as two letters, which gives the answer away. */
import { flagUrl } from './flagUrl.js'
export default function Flag({ id, size = 'md', alt = '' }) {
  return <img className={`flag flag-${size}`} src={flagUrl(id)} alt={alt} width="640" height="480" draggable="false" decoding="async" />
}
