/**
 * The 17 territories on the United Nations list of Non-Self-Governing Territories.
 *   by      the administering power (a country id); null where the UN lists none
 *   shape   its id on the map; Tokelau is too small for the map's source
 *   capital null where there is none, where it is in dispute, or where it shares the territory's name
 *   flag    false where the flag itself is in dispute
 */
const T = (id, name, by, region, tier, capital, fact, more = {}) => ({ id, name, by, region, tier, capital, fact, aliases: [], capitalAliases: [], shape: `~${name}`, flag: true, ...more })
export const TERRITORIES = [
  T('EH', 'Western Sahara', null, 'far', 1, null, 'Spain left in 1976. Morocco controls most of it, the Polisario Front seeks independence, and the UN lists no administering power.', { flag: false }),
  T('AI', 'Anguilla', 'GB', 'Caribbean', 2, 'The Valley', 'Anguilla broke away from Saint Kitts and Nevis in 1967 and chose to stay with Britain.', { capitalAliases: ['Valley'] }),
  T('BM', 'Bermuda', 'GB', 'far', 1, 'Hamilton', 'Bermuda began with a shipwreck: English settlers bound for Virginia ran aground there in 1609.', { aliases: ['Bermudas'] }),
  T('VG', 'British Virgin Islands', 'GB', 'Caribbean', 1, 'Road Town', 'The British Virgin Islands use the US dollar.', { aliases: ['BVI', 'British Virgin Island'] }),
  T('KY', 'Cayman Islands', 'GB', 'Caribbean', 1, 'George Town', 'There are three islands: Grand Cayman, Little Cayman and Cayman Brac.', { aliases: ['Caymans', 'Cayman'], capitalAliases: ['Georgetown'] }),
  T('FK', 'Falkland Islands', 'GB', 'far', 1, 'Stanley', 'Argentina also claims them, as the Malvinas. The two countries went to war over the islands in 1982.', { aliases: ['Falklands', 'Malvinas', 'Islas Malvinas', 'Falkland Islands (Malvinas)'], capitalAliases: ['Port Stanley'] }),
  T('MS', 'Montserrat', 'GB', 'Caribbean', 2, null, 'A volcano buried its capital, Plymouth, in the 1990s. Much of the island is still off limits.'),
  T('SH', 'Saint Helena', 'GB', 'far', 2, 'Jamestown', 'Napoleon died in exile on Saint Helena in 1821.', { aliases: ['Saint Helena, Ascension and Tristan da Cunha'] }),
  T('TC', 'Turks and Caicos Islands', 'GB', 'Caribbean', 2, 'Cockburn Town', 'The Turks and Caicos lie southeast of the Bahamas and use the US dollar.', { aliases: ['Turks and Caicos', 'Turks & Caicos'], capitalAliases: ['Grand Turk'] }),
  T('VI', 'US Virgin Islands', 'US', 'Caribbean', 1, 'Charlotte Amalie', 'The United States bought these islands from Denmark in 1917.', { aliases: ['United States Virgin Islands', 'USVI', 'Virgin Islands', 'American Virgin Islands'], shape: '~United States Virgin Islands' }),
  T('GI', 'Gibraltar', 'GB', 'far', 1, null, 'Spain gave up Gibraltar in 1713 but still claims it.'),
  T('AS', 'American Samoa', 'US', 'Pacific', 2, 'Pago Pago', 'American Samoa is the only inhabited US territory south of the equator.', { capitalAliases: ['Fagatogo'] }),
  T('PF', 'French Polynesia', 'FR', 'Pacific', 1, 'Papeete', 'Its more than 100 islands include Tahiti and Bora Bora.'),
  T('GU', 'Guam', 'US', 'Pacific', 1, 'Hagåtña', 'Spain handed Guam to the United States in 1898.', { capitalAliases: ['Agana'] }),
  T('NC', 'New Caledonia', 'FR', 'Pacific', 1, 'Nouméa', 'New Caledonia voted on independence in 2018, 2020 and 2021. Each time the answer was no.'),
  T('PN', 'Pitcairn Islands', 'GB', 'Pacific', 2, 'Adamstown', 'About 50 people live here, many descended from the mutineers of the Bounty.', { aliases: ['Pitcairn', 'Pitcairn Island'] }),
  T('TK', 'Tokelau', 'NZ', 'Pacific', 2, null, 'Tokelau is three atolls with no airport. The only way in is by boat.', { shape: null }),
]
export const territoryById = new Map(TERRITORIES.map(t => [t.id, t]))
export const POWERS = ['GB', 'US', 'FR', 'NZ']
const KINDS = { map: t => !!t.shape, flag: t => t.flag, who: t => !!t.by, capital: t => !!t.capital }
/** Every question there is about them: { id: 'GU|flag', tier }. */
export const TERRITORY_QUESTIONS = TERRITORIES.flatMap(t => Object.keys(KINDS).filter(k => KINDS[k](t)).map(k => ({ id: `${t.id}|${k}`, tier: t.tier })))
