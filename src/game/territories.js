/**
 * Places that are not among the game's 197 countries: the 17 on the United Nations list of
 * Non-Self-Governing Territories, 17 more inhabited ones such as Greenland and Puerto Rico, and the
 * five regions of France that lie overseas.
 *   un      on the UN list
 *   by      the country that administers it or that it belongs to (a country id); null where that is in dispute or not that simple
 *   part    the country it is fully part of. On the map it is drawn, and counts, as that country unless territories are switched on
 *   source  its name in the map's source, if different
 *   capital null where there is none, where it is in dispute, or where the question would be ambiguous
 *   who     false where its name gives away the country
 *   flag    false where the flag is in dispute, or is simply the French flag
 */
const T = (id, name, by, continent, region, tier, capital, fact, more = {}) => ({ id, name, by, continent, region, tier, capital, fact, aliases: [], capitalAliases: [], source: name, flag: true, who: true, un: false, part: null, ...more })
const UN = (...a) => ({ ...T(...a), un: true })
const NA = 'North America', SA = 'South America', OC = 'Oceania', EU = 'Europe', AF = 'Africa'
export const TERRITORIES = [
  UN('EH', 'Western Sahara', null, AF, 'far', 1, null, 'Spain left in 1976. Morocco controls most of it, the Polisario Front seeks independence, and the UN lists no administering power.', { flag: false }),
  UN('AI', 'Anguilla', 'GB', NA, 'Caribbean', 2, 'The Valley', 'Anguilla broke away from Saint Kitts and Nevis in 1967 and chose to stay with Britain.', { capitalAliases: ['Valley'] }),
  UN('BM', 'Bermuda', 'GB', NA, 'far', 1, 'Hamilton', 'Bermuda began with a shipwreck: English settlers bound for Virginia ran aground there in 1609.', { aliases: ['Bermudas'] }),
  UN('VG', 'British Virgin Islands', 'GB', NA, 'Caribbean', 1, 'Road Town', 'The British Virgin Islands use the US dollar.', { aliases: ['BVI', 'British Virgin Island'] }),
  UN('KY', 'Cayman Islands', 'GB', NA, 'Caribbean', 1, 'George Town', 'There are three islands: Grand Cayman, Little Cayman and Cayman Brac.', { aliases: ['Caymans', 'Cayman'], capitalAliases: ['Georgetown'] }),
  UN('FK', 'Falkland Islands', 'GB', SA, 'far', 1, 'Stanley', 'Argentina also claims them, as the Malvinas. The two countries went to war over the islands in 1982.', { aliases: ['Falklands', 'Malvinas', 'Islas Malvinas', 'Falkland Islands (Malvinas)'], capitalAliases: ['Port Stanley'] }),
  UN('MS', 'Montserrat', 'GB', NA, 'Caribbean', 2, null, 'A volcano buried its capital, Plymouth, in the 1990s. Much of the island is still off limits.'),
  UN('SH', 'Saint Helena', 'GB', AF, 'far', 2, 'Jamestown', 'Napoleon died in exile on Saint Helena in 1821.', { aliases: ['Saint Helena, Ascension and Tristan da Cunha'] }),
  UN('TC', 'Turks and Caicos Islands', 'GB', NA, 'Caribbean', 2, 'Cockburn Town', 'The Turks and Caicos lie southeast of the Bahamas and use the US dollar.', { aliases: ['Turks and Caicos', 'Turks & Caicos'], capitalAliases: ['Grand Turk'] }),
  UN('VI', 'US Virgin Islands', 'US', NA, 'Caribbean', 1, 'Charlotte Amalie', 'The United States bought these islands from Denmark in 1917.', { aliases: ['United States Virgin Islands', 'USVI', 'Virgin Islands', 'American Virgin Islands'], source: 'United States Virgin Islands' }),
  UN('GI', 'Gibraltar', 'GB', EU, 'far', 1, null, 'Spain gave up Gibraltar in 1713 but still claims it.'),
  UN('AS', 'American Samoa', 'US', OC, 'Pacific', 2, 'Pago Pago', 'American Samoa is the only inhabited US territory south of the equator.', { capitalAliases: ['Fagatogo'] }),
  UN('PF', 'French Polynesia', 'FR', OC, 'Pacific', 1, 'Papeete', 'Its more than 100 islands include Tahiti and Bora Bora.'),
  UN('GU', 'Guam', 'US', OC, 'Pacific', 1, 'Hagåtña', 'Spain handed Guam to the United States in 1898.', { capitalAliases: ['Agana'] }),
  UN('NC', 'New Caledonia', 'FR', OC, 'Pacific', 1, 'Nouméa', 'New Caledonia voted on independence in 2018, 2020 and 2021. Each time the answer was no.'),
  UN('PN', 'Pitcairn Islands', 'GB', OC, 'Pacific', 2, 'Adamstown', 'About 50 people live here, many descended from the mutineers of the Bounty.', { aliases: ['Pitcairn', 'Pitcairn Island'] }),
  UN('TK', 'Tokelau', 'NZ', OC, 'Pacific', 2, null, 'Tokelau is three atolls with no airport. The only way in is by boat.'),

  T('GL', 'Greenland', 'DK', NA, 'far', 1, 'Nuuk', 'Greenland is the largest island in the world. It runs its own affairs within the Kingdom of Denmark.', { capitalAliases: ['Godthab'] }),
  T('FO', 'Faroe Islands', 'DK', EU, 'far', 1, 'Tórshavn', 'The Faroes are 18 islands between Scotland and Iceland, self-governing within the Kingdom of Denmark.', { aliases: ['Faroes', 'Faeroe Islands', 'Faroe'] }),
  T('PR', 'Puerto Rico', 'US', NA, 'Caribbean', 1, 'San Juan', 'Puerto Ricans are US citizens, but on the island they cannot vote for president.', { aliases: ['Porto Rico'] }),
  T('AW', 'Aruba', 'NL', NA, 'Caribbean', 1, 'Oranjestad', 'Aruba lies just off Venezuela and is part of the Kingdom of the Netherlands.'),
  T('CW', 'Curaçao', 'NL', NA, 'Caribbean', 1, 'Willemstad', 'Curaçao is part of the Kingdom of the Netherlands. Its capital is known for its colorful waterfront.'),
  T('SX', 'Sint Maarten', 'NL', NA, 'Caribbean', 2, 'Philipsburg', 'Sint Maarten is the Dutch part of an island it shares with French Saint Martin.'),
  T('MF', 'Saint Martin', 'FR', NA, 'Caribbean', 2, 'Marigot', 'Saint Martin is the French part of an island it shares with Dutch Sint Maarten.', { flag: false }),
  T('BL', 'Saint Barthélemy', 'FR', NA, 'Caribbean', 2, 'Gustavia', 'This French island belonged to Sweden until 1878. Its capital is named after a Swedish king.', { aliases: ['Saint Barts', 'Saint Barths', 'Saint Barth'], flag: false, source: 'Saint Barthelemy' }),
  T('PM', 'Saint Pierre and Miquelon', 'FR', NA, 'far', 2, 'Saint-Pierre', 'These islands off Newfoundland are all that is left of France in North America beyond the Caribbean.', { flag: false }),
  T('JE', 'Jersey', null, EU, 'far', 1, 'Saint Helier', 'Jersey belongs to the British Crown but is not part of the United Kingdom.'),
  T('GG', 'Guernsey', null, EU, 'far', 2, 'Saint Peter Port', 'Guernsey belongs to the British Crown but is not part of the United Kingdom.'),
  T('IM', 'Isle of Man', null, EU, 'far', 1, 'Douglas', 'The Isle of Man belongs to the British Crown but is not part of the United Kingdom. Its parliament is called Tynwald.', { aliases: ['Man', 'Mann'] }),
  T('NF', 'Norfolk Island', 'AU', OC, 'Pacific', 2, null, 'Descendants of the Bounty mutineers moved here from Pitcairn in 1856. It is part of Australia.', { aliases: ['Norfolk'] }),
  T('CK', 'Cook Islands', null, OC, 'Pacific', 2, 'Avarua', 'The Cook Islands govern themselves in free association with New Zealand.', { aliases: ['Cook Island'] }),
  T('NU', 'Niue', null, OC, 'Pacific', 2, 'Alofi', 'Niue governs itself in free association with New Zealand.'),
  T('WF', 'Wallis and Futuna', 'FR', OC, 'Pacific', 2, 'Mata-Utu', 'Wallis and Futuna is French, and still has three traditional kingdoms.', { capitalAliases: ['Matautu'], flag: false }),
  T('MP', 'Northern Mariana Islands', 'US', OC, 'Pacific', 2, 'Saipan', 'These islands north of Guam chose to join the United States in the 1970s.', { aliases: ['Northern Marianas', 'Northern Mariana'], capitalAliases: ['Capitol Hill'] }),

  T('GF', 'French Guiana', 'FR', SA, 'far', 1, 'Cayenne', 'French Guiana is part of France, in South America. Europe launches its space rockets there.', { aliases: ['French Guyana', 'Guyane', 'Guiana'], flag: false, who: false, part: 'FR' }),
  T('GP', 'Guadeloupe', 'FR', NA, 'Caribbean', 1, 'Basse-Terre', 'Guadeloupe is part of France. Its two main islands together look like a butterfly.', { flag: false, part: 'FR' }),
  T('MQ', 'Martinique', 'FR', NA, 'Caribbean', 1, 'Fort-de-France', 'Martinique is part of France. In 1902 its volcano, Mount Pelée, destroyed the town of Saint-Pierre.', { flag: false, part: 'FR' }),
  T('RE', 'Réunion', 'FR', AF, 'far', 1, 'Saint-Denis', 'Réunion is part of France, in the Indian Ocean. It has one of the most active volcanoes in the world.', { aliases: ['La Réunion', 'Reunion Island'], flag: false, part: 'FR' }),
  T('YT', 'Mayotte', 'FR', AF, 'far', 2, 'Mamoudzou', 'Mayotte is part of France. It chose to stay when the other Comoro islands became independent in 1975, and the Comoros still claim it.', { flag: false, part: 'FR' }),
]
export const territoryById = new Map(TERRITORIES.map(t => [t.id, t]))
export const TERRITORY_IDS = new Set(TERRITORIES.map(t => t.id))
/** terr: 'un' for the UN list, 'all' for every one of them. */
export const territoriesIn = terr => (terr === 'un' ? TERRITORIES.filter(t => t.un) : TERRITORIES)
export const POWERS = ['GB', 'US', 'FR', 'NZ', 'DK', 'NL', 'AU']
const KINDS = { map: () => true, flag: t => t.flag, who: t => t.who && !!t.by, capital: t => !!t.capital }
/** Every question the Territories game has: { id: 'GU|flag', tier, un }. */
export const TERRITORY_QUESTIONS = TERRITORIES.flatMap(t => Object.keys(KINDS).filter(k => KINDS[k](t)).map(k => ({ id: `${t.id}|${k}`, tier: t.tier, un: t.un })))

/** The other games that can ask about territories, and which ones each can fairly ask about. */
const FITS = { map: () => true, find: () => true, flag: t => t.flag, capital: t => !!t.capital, identify: t => !!t.capital }
export const PLACE_MODES = Object.keys(FITS)
export const fitsMode = (t, mode) => !!FITS[mode]?.(t)
