/** Playing on one continent: any game can be kept to one. An area is a continent's name, or null for the whole world. */
export const CONTINENTS = ['Africa', 'Asia', 'Europe', 'North America', 'South America', 'Oceania']
export const AREAS = [{ id: 'world', name: 'World' }, { id: 'Africa', name: 'Africa' }, { id: 'Asia', name: 'Asia' }, { id: 'Europe', name: 'Europe' }, { id: 'North America', name: 'N. America' }, { id: 'South America', name: 'S. America' }, { id: 'Oceania', name: 'Oceania' }]
export const areaOf = id => (CONTINENTS.includes(id) ? id : null)
export const shortArea = id => AREAS.find(a => a.id === id)?.name || ''
