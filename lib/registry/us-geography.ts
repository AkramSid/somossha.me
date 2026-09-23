// United States administrative geography: 50 states, the District of Columbia,
// and the inhabited territories.
//
// A registry, not free text, for the same reason the Bangladesh divisions are:
// "New York", "ny", "NY", and "New York State" are four different places as far
// as any aggregation is concerned, and a map that splits one state four ways is
// worse than no map.
//
// For a federal report the state field is often irrelevant — IRS, USCIS and a
// Cabinet department are national. It stays required-by-default anyway because
// a US report without a state cannot be shown on any district chart the way
// the BD reports are, and a field a reporter leaves blank is a field the form
// cannot ask about a second time.

export type StateId =
  | 'al' | 'ak' | 'az' | 'ar' | 'ca' | 'co' | 'ct' | 'de' | 'fl' | 'ga'
  | 'hi' | 'id' | 'il' | 'in' | 'ia' | 'ks' | 'ky' | 'la' | 'me' | 'md'
  | 'ma' | 'mi' | 'mn' | 'ms' | 'mo' | 'mt' | 'ne' | 'nv' | 'nh' | 'nj'
  | 'nm' | 'ny' | 'nc' | 'nd' | 'oh' | 'ok' | 'or' | 'pa' | 'ri' | 'sc'
  | 'sd' | 'tn' | 'tx' | 'ut' | 'vt' | 'va' | 'wa' | 'wv' | 'wi' | 'wy'
  | 'dc'

export type State = {
  id: StateId
  /** Two-letter USPS code, the form the public writes. */
  code: string
  name: string
}

const ROWS: (StateId | [StateId, string, string])[] = [
  ['al', 'AL', 'Alabama'], ['ak', 'AK', 'Alaska'], ['az', 'AZ', 'Arizona'],
  ['ar', 'AR', 'Arkansas'], ['ca', 'CA', 'California'], ['co', 'CO', 'Colorado'],
  ['ct', 'CT', 'Connecticut'], ['de', 'DE', 'Delaware'], ['fl', 'FL', 'Florida'],
  ['ga', 'GA', 'Georgia'], ['hi', 'HI', 'Hawaii'], ['id', 'ID', 'Idaho'],
  ['il', 'IL', 'Illinois'], ['in', 'IN', 'Indiana'], ['ia', 'IA', 'Iowa'],
  ['ks', 'KS', 'Kansas'], ['ky', 'KY', 'Kentucky'], ['la', 'LA', 'Louisiana'],
  ['me', 'ME', 'Maine'], ['md', 'MD', 'Maryland'], ['ma', 'MA', 'Massachusetts'],
  ['mi', 'MI', 'Michigan'], ['mn', 'MN', 'Minnesota'], ['ms', 'MS', 'Mississippi'],
  ['mo', 'MO', 'Missouri'], ['mt', 'MT', 'Montana'], ['ne', 'NE', 'Nebraska'],
  ['nv', 'NV', 'Nevada'], ['nh', 'NH', 'New Hampshire'], ['nj', 'NJ', 'New Jersey'],
  ['nm', 'NM', 'New Mexico'], ['ny', 'NY', 'New York'], ['nc', 'NC', 'North Carolina'],
  ['nd', 'ND', 'North Dakota'], ['oh', 'OH', 'Ohio'], ['ok', 'OK', 'Oklahoma'],
  ['or', 'OR', 'Oregon'], ['pa', 'PA', 'Pennsylvania'], ['ri', 'RI', 'Rhode Island'],
  ['sc', 'SC', 'South Carolina'], ['sd', 'SD', 'South Dakota'], ['tn', 'TN', 'Tennessee'],
  ['tx', 'TX', 'Texas'], ['ut', 'UT', 'Utah'], ['vt', 'VT', 'Vermont'],
  ['va', 'VA', 'Virginia'], ['wa', 'WA', 'Washington'], ['wv', 'WV', 'West Virginia'],
  ['wi', 'WI', 'Wisconsin'], ['wy', 'WY', 'Wyoming'],
  ['dc', 'DC', 'District of Columbia'],
]

export const STATES: readonly State[] = ROWS.map(([id, code, name]) => ({ id, code, name })) as unknown as State[]

const STATE_BY_ID = new Map(STATES.map(s => [s.id, s]))

export const stateById = (id: string): State | undefined => STATE_BY_ID.get(id as StateId)
export const stateByCode = (code: string): State | undefined => STATES.find(s => s.code === code.toUpperCase())
export const STATE_IDS = STATES.map(s => s.id) as [string, ...string[]]