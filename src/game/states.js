/**
 * The 50 states of the USA, for Find It. A question's id is 'US-CA' for the state, or 'US-CA|capital' for the state its capital is in.
 *   region   as the US Census Bureau divides the country
 *   tier     1 if most people outside the country know it, 2 if not; capTier is the same for its capital
 */
const S = (code, name, region, tier, capital, capTier, fact) => ({ id: `US-${code}`, name, region, tier, capital, capTier, fact })
const W = 'West', M = 'Midwest', D = 'South', E = 'Northeast'
export const STATES = [
  S('AL', 'Alabama', D, 2, 'Montgomery', 2, 'Rosa Parks refused to give up her bus seat in Montgomery, Alabama, in 1955.'),
  S('AK', 'Alaska', W, 1, 'Juneau', 1, 'No road leads to Juneau, the capital. You arrive by boat or by plane.'),
  S('AZ', 'Arizona', W, 1, 'Phoenix', 1, 'The Grand Canyon is in the north of Arizona.'),
  S('AR', 'Arkansas', D, 2, 'Little Rock', 2, 'At Crater of Diamonds State Park, visitors may keep the diamonds they find.'),
  S('CA', 'California', W, 1, 'Sacramento', 1, 'More people live in California than in any other state.'),
  S('CO', 'Colorado', W, 1, 'Denver', 1, 'Denver is called the Mile High City because it lies a mile above sea level.'),
  S('CT', 'Connecticut', E, 2, 'Hartford', 2, 'Yale University is in New Haven, Connecticut.'),
  S('DE', 'Delaware', D, 2, 'Dover', 2, 'In 1787 Delaware was the first state to approve the Constitution.'),
  S('FL', 'Florida', D, 1, 'Tallahassee', 2, 'The Apollo missions to the Moon lifted off from Florida’s coast.'),
  S('GA', 'Georgia', D, 1, 'Atlanta', 1, 'Atlanta hosted the Summer Olympics in 1996.'),
  S('HI', 'Hawaii', W, 1, 'Honolulu', 1, 'Hawaii was the last state to join, in 1959.'),
  S('ID', 'Idaho', W, 2, 'Boise', 2, 'Idaho grows more potatoes than any other state.'),
  S('IL', 'Illinois', M, 1, 'Springfield', 2, 'Abraham Lincoln lived in Springfield before he became president.'),
  S('IN', 'Indiana', M, 2, 'Indianapolis', 1, 'The first Indianapolis 500 car race was held in 1911.'),
  S('IA', 'Iowa', M, 2, 'Des Moines', 2, 'Iowa grows more corn than any other state.'),
  S('KS', 'Kansas', M, 2, 'Topeka', 2, 'The Wizard of Oz begins on a farm in Kansas.'),
  S('KY', 'Kentucky', D, 2, 'Frankfort', 2, 'The Kentucky Derby has been run in Louisville every year since 1875.'),
  S('LA', 'Louisiana', D, 1, 'Baton Rouge', 1, 'Jazz was born in New Orleans, Louisiana.'),
  S('ME', 'Maine', E, 1, 'Augusta', 2, 'Maine is the only state that borders exactly one other state.'),
  S('MD', 'Maryland', D, 2, 'Annapolis', 2, 'The US Naval Academy is in Annapolis.'),
  S('MA', 'Massachusetts', E, 1, 'Boston', 1, 'The Boston Tea Party took place in 1773.'),
  S('MI', 'Michigan', M, 1, 'Lansing', 2, 'Michigan touches four of the five Great Lakes.'),
  S('MN', 'Minnesota', M, 1, 'Saint Paul', 1, 'The Mississippi River begins at Lake Itasca in Minnesota.'),
  S('MS', 'Mississippi', D, 2, 'Jackson', 2, 'Elvis Presley was born in Tupelo, Mississippi.'),
  S('MO', 'Missouri', M, 2, 'Jefferson City', 2, 'The Gateway Arch in St. Louis, Missouri, is 192 meters (630 feet) tall.'),
  S('MT', 'Montana', W, 2, 'Helena', 2, 'Glacier National Park is in Montana, on the Canadian border.'),
  S('NE', 'Nebraska', M, 2, 'Lincoln', 2, 'Nebraska is the only state whose legislature has a single chamber.'),
  S('NV', 'Nevada', W, 1, 'Carson City', 2, 'Las Vegas is the largest city in Nevada, but not the capital.'),
  S('NH', 'New Hampshire', E, 2, 'Concord', 2, 'New Hampshire has the shortest ocean coast of any state that has one.'),
  S('NJ', 'New Jersey', E, 2, 'Trenton', 2, 'New Jersey is the most densely populated state.'),
  S('NM', 'New Mexico', W, 2, 'Santa Fe', 1, 'Santa Fe is the highest state capital, at about 2,100 meters (7,000 feet).'),
  S('NY', 'New York', E, 1, 'Albany', 1, 'George Washington became president in New York City, the capital at the time.'),
  S('NC', 'North Carolina', D, 2, 'Raleigh', 2, 'The Wright brothers made their first powered flight in North Carolina in 1903.'),
  S('ND', 'North Dakota', M, 2, 'Bismarck', 2, 'Bismarck is named after the German chancellor Otto von Bismarck.'),
  S('OH', 'Ohio', M, 1, 'Columbus', 1, 'Neil Armstrong, the first person on the Moon, was born in Ohio.'),
  S('OK', 'Oklahoma', D, 2, 'Oklahoma City', 1, 'The Cherokee Nation has its capital in Tahlequah, Oklahoma.'),
  S('OR', 'Oregon', W, 1, 'Salem', 2, 'Crater Lake in Oregon is the deepest lake in the United States.'),
  S('PA', 'Pennsylvania', E, 1, 'Harrisburg', 2, 'The Declaration of Independence was signed in Philadelphia, Pennsylvania.'),
  S('RI', 'Rhode Island', E, 2, 'Providence', 2, 'Rhode Island is the smallest state.'),
  S('SC', 'South Carolina', D, 2, 'Columbia', 2, 'The Civil War began at Fort Sumter, South Carolina, in 1861.'),
  S('SD', 'South Dakota', M, 2, 'Pierre', 2, 'The faces of four presidents are carved into Mount Rushmore in South Dakota.'),
  S('TN', 'Tennessee', D, 2, 'Nashville', 1, 'Nashville is the home of country music.'),
  S('TX', 'Texas', D, 1, 'Austin', 1, 'Texas was a country of its own from 1836 to 1845.'),
  S('UT', 'Utah', W, 1, 'Salt Lake City', 1, 'The Great Salt Lake in Utah is saltier than the ocean.'),
  S('VT', 'Vermont', E, 2, 'Montpelier', 2, 'Vermont makes more maple syrup than any other state.'),
  S('VA', 'Virginia', D, 1, 'Richmond', 1, 'Eight US presidents were born in Virginia, more than in any other state.'),
  S('WA', 'Washington', W, 1, 'Olympia', 2, 'Mount Rainier, a volcano, is the highest point in Washington.'),
  S('WV', 'West Virginia', D, 2, 'Charleston', 2, 'West Virginia split from Virginia during the Civil War.'),
  S('WI', 'Wisconsin', M, 2, 'Madison', 2, 'Wisconsin makes more cheese than any other state.'),
  S('WY', 'Wyoming', W, 2, 'Cheyenne', 2, 'Fewer people live in Wyoming than in any other state.'),
]
export const stateById = new Map(STATES.map(s => [s.id, s]))
/** Is a question's id about a state? Those are asked on their own map. */
export const isState = id => /^US-/.test(id || '')
