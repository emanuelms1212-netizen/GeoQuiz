/**
 * Country data — delegates entirely to questionLoader (public/data/countries.json)
 */
export {
  loadCountries,
  getCountriesByDifficulty,
  getLandmarksByDifficulty,
} from '../utils/questionLoader'

/** Legacy no-op export kept so any stray sync imports don't crash */
export const COUNTRIES = []
