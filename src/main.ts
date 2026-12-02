import './style.css'
import * as d3 from 'd3'
import { feature } from 'topojson-client'
import type { FeatureCollection, Geometry } from 'geojson'

type MigrationRecord = {
  Destination: string
  'Destination Code': string
  Origin: string
  'Origin Code': string
  Year: number
  Sex: string
  'Migrant Stock': number
}

type MapFeature = {
  type: 'Feature'
  id?: string | number
  properties: { name?: string }
  geometry: Geometry
}

type Corridor = {
  country: string
  value: number
  direction: 'Immigration' | 'Emigration'
  comparison?: boolean
  rank?: number
}

type LocationLevel = 'World' | 'Continent' | 'Region' | 'Country'
type Direction = 'Both' | 'Immigration' | 'Emigration'
type ProjectionMode = 'globe' | 'flat'
type RankingSection = { title: string; direction: Corridor['direction']; items: Corridor[] }
type TrendSeries = { name: string; values: { year: number; value: number }[]; colour: string; axis: 'left' | 'right' }

const years = [1990, 1995, 2000, 2005, 2010, 2015, 2020, 2024]
const rankingLimit = 10
const colours = { immigration: '#cf4e16', emigration: '#1056b2' }
const formatNumber = d3.format(',.3~s')
const formatExact = d3.format(',.0f')
const continents = ['Africa', 'Asia', 'Europe', 'Latin America and the Caribbean', 'North America', 'Oceania']
const dataPlaceNames: Record<string, string> = {
  Africa: 'AFRICA',
  Asia: 'ASIA',
  Europe: 'EUROPE',
  'Latin America and the Caribbean': 'LATIN AMERICA AND THE CARIBBEAN',
  'North America': 'NORTHERN AMERICA',
  Oceania: 'OCEANIA',
  'Dem. Rep. Congo': 'Democratic Republic of the Congo',
  Russia: 'Russian Federation',
}
const shortPlaceNames: Record<string, string> = {
  'United States of America': 'USA',
  'United States': 'USA',
  'United Kingdom': 'UK',
  'United Arab Emirates': 'UAE',
  'Russian Federation': 'Russia',
  'Dem. Rep. Congo': 'DR Congo',
  'Democratic Republic of the Congo': 'DR Congo',
  'Central African Rep.': 'CAR',
  'Bosnia and Herz.': 'Bosnia',
  'Dominican Rep.': 'Dominican Rep.',
  'Antigua and Barbuda': 'Antigua',
  'Trinidad and Tobago': 'Trinidad',
  'Saint Vincent and the Grenadines': 'St. Vincent',
  'Papua New Guinea': 'PNG',
  'Equatorial Guinea': 'Eq. Guinea',
  'Solomon Islands': 'Solomon Is.',
  'Marshall Islands': 'Marshall Is.',
  'Federated States of Micronesia': 'Micronesia',
  'Sao Tome and Principe': 'São Tomé',
  'Saint Kitts and Nevis': 'St. Kitts',
  'Saint Lucia': 'St. Lucia',
  'Latin America and the Caribbean': 'Latin America',
  'Oceania (excluding Australia and New Zealand)': 'Oceania (rest)',
  'Australia/New Zealand': 'Aus/NZ',
  'Northern America': 'North America',
}
dataPlaceNames['Northern America'] = 'NORTHERN AMERICA'
const getShortPlaceName = (name: string): string => {
  if (shortPlaceNames[name]) return shortPlaceNames[name]
  if (name.length > 18) return name.replace(/\s*\([^)]*\)/g, '').trim()
  return name
}
let countryDataNames: Record<string, string> = {}
let mapPlaceNames: Record<string, string> = {}
const regions = ['Australia/New Zealand', 'Caribbean', 'Central America', 'Central Asia', 'Eastern Africa', 'Eastern Asia', 'Eastern Europe', 'Middle Africa', 'Northern Africa', 'Northern America', 'Northern Europe', 'Oceania (excluding Australia and New Zealand)', 'South America', 'South-Eastern Asia', 'Southern Africa', 'Southern Asia', 'Southern Europe', 'Western Africa', 'Western Asia', 'Western Europe']
const countryCoordinates: Record<string, [number, number]> = {
  France: [2.2, 46.2],
}
const locationCoordinates: Record<string, [number, number]> = {
  Africa: [20, 0],
  Asia: [90, 35],
  Europe: [15, 54],
  'Latin America and the Caribbean': [-65, -15],
  'North America': [-100, 40],
  Oceania: [135, -25],
  Caribbean: [-70, 18],
  'Australia/New Zealand': [145, -28],
  'Central America': [-88, 15],
  'Central Asia': [67, 42],
  'Eastern Africa': [42, 2],
  'Eastern Asia': [120, 35],
  'Eastern Europe': [30, 52],
  'Middle Africa': [20, 0],
  'Northern Africa': [15, 30],
  'Northern America': [-100, 50],
  'Northern Europe': [20, 60],
  'Oceania (excluding Australia and New Zealand)': [155, -10],
  'South America': [-60, -15],
  'South-Eastern Asia': [105, 10],
  'Southern Africa': [25, -25],
  'Southern Asia': [78, 22],
  'Southern Europe': [15, 40],
  'Western Africa': [-5, 12],
  'Western Asia': [45, 32],
  'Western Europe': [5, 50],
}
const locationMembers: Record<string, Set<string>> = {
  Africa: new Set(['Algeria', 'Angola', 'Benin', 'Botswana', 'Burkina Faso', 'Burundi', 'Cameroon', 'Central African Rep.', 'Chad', 'Congo', 'Côte d\'Ivoire', 'CÃ´te d’Ivoire', 'Dem. Rep. Congo', 'Djibouti', 'Egypt', 'Eq. Guinea', 'Eritrea', 'eSwatini', 'Ethiopia', 'Gabon', 'Gambia', 'Ghana', 'Guinea', 'Guinea-Bissau', 'Kenya', 'Lesotho', 'Liberia', 'Libya', 'Madagascar', 'Malawi', 'Mali', 'Mauritania', 'Mauritius', 'Morocco', 'Mozambique', 'Namibia', 'Niger', 'Nigeria', 'Rwanda', 'S. Sudan', 'Senegal', 'Seychelles', 'Sierra Leone', 'Somalia', 'South Africa', 'Sudan', 'Tanzania', 'Togo', 'Tunisia', 'Uganda', 'W. Sahara', 'Zambia', 'Zimbabwe']),
  Asia: new Set(['Afghanistan', 'Armenia', 'Azerbaijan', 'Bahrain', 'Bangladesh', 'Bhutan', 'Brunei', 'Cambodia', 'China', 'Cyprus', 'Georgia', 'India', 'Indonesia', 'Iran', 'Iraq', 'Israel', 'Japan', 'Jordan', 'Kazakhstan', 'Kuwait', 'Kyrgyzstan', 'Laos', 'Lebanon', 'Malaysia', 'Maldives', 'Mongolia', 'Myanmar', 'Nepal', 'North Korea', 'Oman', 'Pakistan', 'Palestine', 'Philippines', 'Qatar', 'Saudi Arabia', 'Singapore', 'South Korea', 'Sri Lanka', 'Syria', 'Taiwan', 'Tajikistan', 'Thailand', 'Timor-Leste', 'Turkey', 'Turkmenistan', 'United Arab Emirates', 'Uzbekistan', 'Vietnam', 'Yemen']),
  Europe: new Set(['Albania', 'Andorra', 'Austria', 'Belarus', 'Belgium', 'Bosnia and Herz.', 'Bulgaria', 'Croatia', 'Czechia', 'Denmark', 'Estonia', 'Finland', 'France', 'Germany', 'Greece', 'Hungary', 'Iceland', 'Ireland', 'Italy', 'Kosovo', 'Latvia', 'Lithuania', 'Luxembourg', 'Macedonia', 'Malta', 'Moldova', 'Montenegro', 'Netherlands', 'Norway', 'Poland', 'Portugal', 'Romania', 'Russia', 'Serbia', 'Slovakia', 'Slovenia', 'Spain', 'Sweden', 'Switzerland', 'Ukraine', 'United Kingdom']),
  'Latin America and the Caribbean': new Set(['Argentina', 'Bahamas', 'Belize', 'Bolivia', 'Brazil', 'Chile', 'Colombia', 'Costa Rica', 'Cuba', 'Dominican Rep.', 'Ecuador', 'El Salvador', 'Guatemala', 'Guyana', 'Haiti', 'Honduras', 'Jamaica', 'Mexico', 'Nicaragua', 'Panama', 'Paraguay', 'Peru', 'Puerto Rico', 'Suriname', 'Trinidad and Tobago', 'Uruguay', 'Venezuela']),
  'North America': new Set(['Canada', 'Greenland', 'United States of America']),
  Oceania: new Set(['Australia', 'Fiji', 'New Caledonia', 'New Zealand', 'Papua New Guinea', 'Solomon Is.', 'Vanuatu']),
  Caribbean: new Set(['Bahamas', 'Cuba', 'Dominican Rep.', 'Haiti', 'Jamaica', 'Puerto Rico', 'Trinidad and Tobago']),
  'Australia/New Zealand': new Set(['Australia', 'New Zealand']),
  'Central America': new Set(['Belize', 'Costa Rica', 'El Salvador', 'Guatemala', 'Honduras', 'Mexico', 'Nicaragua', 'Panama']),
  'Central Asia': new Set(['Kazakhstan', 'Kyrgyzstan', 'Tajikistan', 'Turkmenistan', 'Uzbekistan']),
  'Eastern Africa': new Set(['Burundi', 'Comoros', 'Djibouti', 'Eritrea', 'Ethiopia', 'Kenya', 'Madagascar', 'Malawi', 'Mauritius', 'Mozambique', 'Rwanda', 'Seychelles', 'Somalia', 'S. Sudan', 'Tanzania', 'Uganda', 'Zambia', 'Zimbabwe']),
  'Eastern Asia': new Set(['China', 'Hong Kong', 'Japan', 'Macao', 'Mongolia', 'North Korea', 'South Korea']),
  'Eastern Europe': new Set(['Belarus', 'Bulgaria', 'Czechia', 'Hungary', 'Poland', 'Moldova', 'Romania', 'Russia', 'Slovakia', 'Ukraine']),
  'Middle Africa': new Set(['Angola', 'Cameroon', 'Central African Rep.', 'Chad', 'Congo', 'Dem. Rep. Congo', 'Eq. Guinea', 'Gabon', 'Sao Tome and Principe']),
  'Northern Africa': new Set(['Algeria', 'Egypt', 'Libya', 'Morocco', 'Sudan', 'Tunisia', 'W. Sahara']),
  'Northern America': new Set(['Canada', 'Greenland', 'United States of America']),
  'Northern Europe': new Set(['Denmark', 'Estonia', 'Finland', 'Iceland', 'Ireland', 'Latvia', 'Lithuania', 'Norway', 'Sweden', 'United Kingdom']),
  'Oceania (excluding Australia and New Zealand)': new Set(['Fiji', 'New Caledonia', 'Papua New Guinea', 'Solomon Is.', 'Vanuatu']),
  'South America': new Set(['Argentina', 'Bolivia', 'Brazil', 'Chile', 'Colombia', 'Ecuador', 'Falkland Is.', 'Guyana', 'Paraguay', 'Peru', 'Suriname', 'Uruguay', 'Venezuela']),
  'South-Eastern Asia': new Set(['Brunei', 'Cambodia', 'Indonesia', 'Laos', 'Malaysia', 'Myanmar', 'Philippines', 'Singapore', 'Thailand', 'Timor-Leste', 'Vietnam']),
  'Southern Africa': new Set(['Botswana', 'Lesotho', 'Namibia', 'South Africa', 'eSwatini']),
  'Southern Asia': new Set(['Afghanistan', 'Bangladesh', 'Bhutan', 'India', 'Iran', 'Maldives', 'Nepal', 'Pakistan', 'Sri Lanka']),
  'Southern Europe': new Set(['Albania', 'Andorra', 'Bosnia and Herz.', 'Croatia', 'Greece', 'Italy', 'Kosovo', 'Macedonia', 'Malta', 'Montenegro', 'Portugal', 'Serbia', 'Slovenia', 'Spain']),
  'Western Africa': new Set(['Benin', 'Burkina Faso', 'Côte d\'Ivoire', 'CÃ´te d’Ivoire', 'Gambia', 'Ghana', 'Guinea', 'Guinea-Bissau', 'Liberia', 'Mali', 'Mauritania', 'Niger', 'Nigeria', 'Senegal', 'Sierra Leone', 'Togo']),
  'Western Asia': new Set(['Armenia', 'Azerbaijan', 'Bahrain', 'Cyprus', 'Georgia', 'Iraq', 'Israel', 'Jordan', 'Kuwait', 'Lebanon', 'Oman', 'Palestine', 'Qatar', 'Saudi Arabia', 'Syria', 'Turkey', 'United Arab Emirates', 'Yemen']),
  'Western Europe': new Set(['Austria', 'Belgium', 'France', 'Germany', 'Liechtenstein', 'Luxembourg', 'Monaco', 'Netherlands', 'Switzerland']),
}

let projectionMode: ProjectionMode = 'globe'
let comparisonTrendMode: 'bilateral' | 'totals' = 'bilateral'

const getCountryCoordinates = (mapFeature: MapFeature): [number, number] => {
  const name = mapFeature.properties.name ?? ''
  return countryCoordinates[name] ?? d3.geoCentroid(mapFeature) as [number, number]
}

const getIncludedCountries = (focal: string, mapFeatures: MapFeature[]): Set<string> => {
  const members = locationMembers[focal]
  if (members) return new Set([...members].filter((name) => mapFeatures.some((mapFeature) => mapFeature.properties.name === name)))
  return new Set()
}

const isOutsideSelectedAggregate = (country: string, focal: string) => !locationMembers[focal]?.has(country)
const getDataPlaceName = (place: string) => countryDataNames[place] ?? dataPlaceNames[place] ?? place
const getMapPlaceName = (dataPlace: string) => mapPlaceNames[dataPlace] ?? dataPlace

document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  <main class="dashboard">
    <header class="masthead">
      <div class="masthead-left">
        <h1>Migration connections</h1>
        <p class="subtitle">International migrant stock <span id="subtitle-year">2024</span>: Where people live abroad, and where people living in a place were born.</p>
      </div>
      <div class="masthead-right">
        <p class="masthead-meta">Source: United Nations DESA, 2024</p>
        <div class="legend"><span><i class="dot immigration"></i>Immigration</span><span><i class="dot emigration"></i>Emigration</span></div>
      </div>
    </header>
    <div class="dashboard-body">
      <div class="left-col">
        <section class="controls" aria-label="Dashboard controls">
          <div class="controls-row controls-row-top">
            <label>Geographic level<select id="level"><option>World</option><option>Country</option><option>Region</option><option>Continent</option></select></label>
            <label>Focal place<select id="focal"></select></label>
            <div id="comparison-control" class="comparison-control">
              <label for="comparison">Compare with<select id="comparison"></select></label>
              <button id="swap-comparison" class="swap-button" type="button" title="Swap focal and comparison places" aria-label="Swap focal and comparison places">⇄</button>
            </div>
            <label id="connection-limit-control">Lines per direction<input id="connection-limit" type="number" min="1" max="200" step="1" value="5" inputmode="numeric"></label>
            <label>Sex<select id="sex"><option>Both sexes</option><option>Male</option><option>Female</option></select></label>
          </div>
          <div class="controls-row controls-row-bottom">
            <div class="button-control year-control">
              <span class="control-label">Snapshot year</span>
              <div class="year-segmented-container">
                <button id="play-years" type="button" class="play-btn" title="Animate through 1990–2024">▶ Play</button>
                <div class="segmented" id="year-buttons" role="group" aria-label="Snapshot year">
                  ${years.map((year) => `<button type="button" data-year="${year}" class="${year === 2024 ? 'active' : ''}">${year}</button>`).join('')}
                </div>
              </div>
              <select id="year" class="state-select" aria-hidden="true">${years.map((year) => `<option>${year}</option>`).join('')}</select>
            </div>
            <div class="button-control direction-control">
              <span class="control-label">Direction</span>
              <div class="segmented" id="direction-buttons" role="group" aria-label="Direction">
                <button type="button" data-direction="Both" class="active">Both</button>
                <button type="button" data-direction="Emigration">Emigration</button>
                <button type="button" data-direction="Immigration">Immigration</button>
              </div>
              <select id="direction" class="state-select" aria-hidden="true"><option>Both</option><option>Emigration</option><option>Immigration</option></select>
            </div>
          </div>
        </section>
        <section class="kpis" id="kpis"></section>
        <article class="panel map-panel">
          <div class="panel-heading">
            <div><h2 id="map-heading-eyebrow">Connection Globe</h2></div>
            <div class="map-heading-controls">
              <div class="segmented proj-segmented" role="group" aria-label="Map projection">
                <button id="proj-globe" class="proj-btn active" type="button" title="3D Orthographic Globe">Globe</button>
                <button id="proj-flat" class="proj-btn" type="button" title="2D Natural Earth Flat Map">Flat Map</button>
              </div>
              <button id="reset-globe" class="reset-button" type="button" title="Reset view">Reset view</button>
            </div>
          </div>
          <div id="map" class="map"></div>
        </article>
      </div>
      <div class="right-col">
        <article class="panel ranking-panel">
          <div class="panel-heading">
            <div>
              <h2 id="ranking-title">Largest connections</h2>
            </div>
            <span class="hint" id="ranking-hint">Stock · ${years[years.length - 1]}</span>
          </div>
          <div id="ranking" class="ranking"></div>
        </article>
        <article class="panel trend-panel">
          <div class="panel-heading">
            <div>
              <h2 id="trend-title">Migration stock trend</h2>
            </div>
            <div class="trend-heading-controls">
              <div id="trend-scope-toggle" class="segmented trend-scope-segmented" style="display: none;" role="group" aria-label="Comparison trend mode">
                <button id="trend-scope-bilateral" type="button" class="active" title="Bilateral corridor stock between both places">Bilateral</button>
                <button id="trend-scope-totals" type="button" title="Total international migration stock of each place">Totals</button>
              </div>
              <div id="trend-legend" class="trend-legend"></div>
            </div>
          </div>
          <div id="trend" class="trend"></div>
        </article>
      </div>
    </div>
  </main>
`

const focalSelect = document.querySelector<HTMLSelectElement>('#focal')!
const levelSelect = document.querySelector<HTMLSelectElement>('#level')!
const controls = document.querySelector<HTMLElement>('.controls')!
const comparisonSelect = document.querySelector<HTMLSelectElement>('#comparison')!
const comparisonControl = document.querySelector<HTMLElement>('#comparison-control')!
const swapComparisonButton = document.querySelector<HTMLButtonElement>('#swap-comparison')!
const connectionLimitControl = document.querySelector<HTMLLabelElement>('#connection-limit-control')!
const connectionLimitInput = document.querySelector<HTMLInputElement>('#connection-limit')!
const yearSelect = document.querySelector<HTMLSelectElement>('#year')!
const directionSelect = document.querySelector<HTMLSelectElement>('#direction')!
const sexSelect = document.querySelector<HTMLSelectElement>('#sex')!
yearSelect.value = '2024'

const loadData = async (): Promise<{ records: MigrationRecord[]; map: MapFeature[] }> => {
  const [records, topology] = await Promise.all([
    d3.csv<MigrationRecord>('/tableau_migration_stock_long.csv', (row) => ({
      Destination: row.Destination.replace(/\*$/, ''),
      'Destination Code': row['Destination Code'],
      Origin: row.Origin.replace(/\*$/, ''),
      'Origin Code': row['Origin Code'],
      Year: Number(row.Year),
      Sex: row.Sex,
      'Migrant Stock': Number(row['Migrant Stock']),
    })),
    d3.json<{ objects: { countries: { type: string; geometries: unknown[] } } }>('/countries-110m.json'),
  ])
  const countries = feature(
    topology as unknown as Parameters<typeof feature>[0],
    topology!.objects.countries as Parameters<typeof feature>[1],
  ) as unknown as FeatureCollection<Geometry, { name?: string }>
  return { records, map: countries.features as MapFeature[] }
}

const isPhysicalPlace = (dataName: string, mapNames: Set<string>) => mapNames.has(getMapPlaceName(dataName))

const getCorridors = (records: MigrationRecord[], focal: string, year: number, sex: string, direction: Direction, mapNames: Set<string>): Corridor[] => {
  if (focal === 'World') {
    const destinations = direction === 'Emigration' ? [] : records
      .filter((d) => d.Origin === 'World' && d.Destination !== 'World' && isPhysicalPlace(d.Destination, mapNames) && d.Year === year && d.Sex === sex)
      .sort((a, b) => b['Migrant Stock'] - a['Migrant Stock'])
      .slice(0, rankingLimit)
      .map((d, index) => ({ country: getMapPlaceName(d.Destination), value: d['Migrant Stock'], direction: 'Immigration' as const, rank: index + 1 }))
    const origins = direction === 'Immigration' ? [] : records
      .filter((d) => d.Destination === 'World' && d.Origin !== 'World' && isPhysicalPlace(d.Origin, mapNames) && d.Year === year && d.Sex === sex)
      .sort((a, b) => b['Migrant Stock'] - a['Migrant Stock'])
      .slice(0, rankingLimit)
      .map((d, index) => ({ country: getMapPlaceName(d.Origin), value: d['Migrant Stock'], direction: 'Emigration' as const, rank: index + 1 }))
    return [...destinations, ...origins]
  }
  const dataFocal = getDataPlaceName(focal)
  const inbound = direction === 'Emigration' ? [] : records
    .filter((d) => d.Destination === dataFocal && isPhysicalPlace(d.Origin, mapNames) && isOutsideSelectedAggregate(getMapPlaceName(d.Origin), focal) && d.Year === year && d.Sex === sex)
    .sort((a, b) => b['Migrant Stock'] - a['Migrant Stock'])
    .slice(0, rankingLimit)
    .map((d, index) => ({ country: getMapPlaceName(d.Origin), value: d['Migrant Stock'], direction: 'Immigration' as const, rank: index + 1 }))
  const outbound = direction === 'Immigration' ? [] : records
    .filter((d) => d.Origin === dataFocal && isPhysicalPlace(d.Destination, mapNames) && isOutsideSelectedAggregate(getMapPlaceName(d.Destination), focal) && d.Year === year && d.Sex === sex)
    .sort((a, b) => b['Migrant Stock'] - a['Migrant Stock'])
    .slice(0, rankingLimit)
    .map((d, index) => ({ country: getMapPlaceName(d.Destination), value: d['Migrant Stock'], direction: 'Emigration' as const, rank: index + 1 }))
  return [...inbound, ...outbound].sort((a, b) => b.value - a.value)
}

const getComparisonCorridors = (records: MigrationRecord[], focal: string, comparison: string, year: number, sex: string, direction: Direction): Corridor[] => {
  if (focal === 'World' || comparison === 'None' || focal === comparison) return []
  const dataFocal = getDataPlaceName(focal)
  const dataComparison = getDataPlaceName(comparison)
  const pair = records.filter((d) => d.Year === year && d.Sex === sex)
  const inbound = direction === 'Emigration' ? [] : pair
    .filter((d) => d.Destination === dataFocal && d.Origin === dataComparison)
    .map((d) => ({ country: comparison, value: d['Migrant Stock'], direction: 'Immigration' as const }))
  const outbound = direction === 'Immigration' ? [] : pair
    .filter((d) => d.Origin === dataFocal && d.Destination === dataComparison)
    .map((d) => ({ country: comparison, value: d['Migrant Stock'], direction: 'Emigration' as const }))
  return [...inbound, ...outbound]
}

const getAllVisibleCorridors = (records: MigrationRecord[], focal: string, year: number, sex: string, direction: Direction, mapNames: Set<string>, connectionLimit: number): Corridor[] => {
  if (focal === 'World') {
    return records
      .filter((d) => d.Destination === 'World' && isPhysicalPlace(d.Origin, mapNames) && d.Year === year && d.Sex === sex)
      .map((d) => ({ country: getMapPlaceName(d.Origin), value: d['Migrant Stock'], direction: 'Immigration' as const }))
  }
  const dataFocal = getDataPlaceName(focal)
  const inbound = direction === 'Emigration' ? [] : records
    .filter((d) => d.Destination === dataFocal && isPhysicalPlace(d.Origin, mapNames) && isOutsideSelectedAggregate(getMapPlaceName(d.Origin), focal) && d.Year === year && d.Sex === sex)
    .sort((a, b) => b['Migrant Stock'] - a['Migrant Stock'])
    .slice(0, connectionLimit)
    .map((d) => ({ country: getMapPlaceName(d.Origin), value: d['Migrant Stock'], direction: 'Immigration' as const }))
  const outbound = direction === 'Immigration' ? [] : records
    .filter((d) => d.Origin === dataFocal && isPhysicalPlace(d.Destination, mapNames) && isOutsideSelectedAggregate(getMapPlaceName(d.Destination), focal) && d.Year === year && d.Sex === sex)
    .sort((a, b) => b['Migrant Stock'] - a['Migrant Stock'])
    .slice(0, connectionLimit)
    .map((d) => ({ country: getMapPlaceName(d.Destination), value: d['Migrant Stock'], direction: 'Emigration' as const }))
  return [...inbound, ...outbound].sort((a, b) => b.value - a.value)
}

const getVisibleCorridors = (records: MigrationRecord[], focal: string, year: number, sex: string, direction: Direction, mapNames: Set<string>, comparison: string, connectionLimit: number): Corridor[] => {
  if (comparison !== 'None') return getComparisonCorridors(records, focal, comparison, year, sex, direction)
  if (focal === 'World') return []
  return getAllVisibleCorridors(records, focal, year, sex, direction, mapNames, connectionLimit)
}

const getWorldHighlights = (records: MigrationRecord[], year: number, sex: string, direction: Direction, mapNames: Set<string>) => {
  const isOriginMode = direction === 'Emigration'
  return records
    .filter((d) => (
      isOriginMode
        ? d.Destination === 'World' && d.Origin !== 'World' && isPhysicalPlace(d.Origin, mapNames)
        : d.Origin === 'World' && d.Destination !== 'World' && isPhysicalPlace(d.Destination, mapNames)
    ) && d.Year === year && d.Sex === sex)
    .sort((a, b) => b['Migrant Stock'] - a['Migrant Stock'])
    .slice(0, 12)
    .map((d) => ({
      country: getMapPlaceName(isOriginMode ? d.Origin : d.Destination),
      value: d['Migrant Stock'],
      direction: (isOriginMode ? 'Emigration' : 'Immigration') as Corridor['direction'],
    }))
}

const getRankingSections = (records: MigrationRecord[], focal: string, comparison: string, year: number, sex: string, direction: Direction, mapNames: Set<string>): RankingSection[] => {
  if (focal === 'World') {
    const items = getCorridors(records, focal, year, sex, direction, mapNames)
    return ([
      { title: 'Top destinations (Immigrants)', direction: 'Immigration' as const, items: items.filter((d) => d.direction === 'Immigration') },
      { title: 'Top origins (Emigrants abroad)', direction: 'Emigration' as const, items: items.filter((d) => d.direction === 'Emigration') },
    ]).filter((section) => section.items.length > 0)
  }
  const all = getCorridors(records, focal, year, sex, direction, mapNames)
  const sections: RankingSection[] = []
  for (const section of [
    { title: `People from ${getShortPlaceName(focal)} live abroad`, direction: 'Emigration' as const },
    { title: `People in ${getShortPlaceName(focal)} come from`, direction: 'Immigration' as const },
  ]) {
    let items = all.filter((item) => item.direction === section.direction).slice(0, rankingLimit)
    if (comparison !== 'None' && (direction === 'Both' || direction === section.direction)) {
      const dataFocal = getDataPlaceName(focal)
      const dataComparison = getDataPlaceName(comparison)
      const comparisonItem = records
        .filter((d) => d.Year === year && d.Sex === sex && (
          section.direction === 'Immigration'
            ? d.Destination === dataFocal && d.Origin === dataComparison
            : d.Origin === dataFocal && d.Destination === dataComparison
        ))
        .map((d) => {
          const rankedRecords = records
            .filter((candidate) => candidate.Year === year && candidate.Sex === sex && (
              section.direction === 'Immigration'
                ? candidate.Destination === dataFocal && isPhysicalPlace(candidate.Origin, mapNames) && isOutsideSelectedAggregate(getMapPlaceName(candidate.Origin), focal)
                : candidate.Origin === dataFocal && isPhysicalPlace(candidate.Destination, mapNames) && isOutsideSelectedAggregate(getMapPlaceName(candidate.Destination), focal)
            ))
            .sort((a, b) => b['Migrant Stock'] - a['Migrant Stock'])
          const rank = rankedRecords.findIndex((candidate) => (
            section.direction === 'Immigration'
              ? candidate.Origin === dataComparison
              : candidate.Destination === dataComparison
          )) + 1
          return { country: comparison, value: d['Migrant Stock'], direction: section.direction, comparison: true, rank }
        })
        .at(0)
      if (comparisonItem) {
        const comparisonIndex = items.findIndex((item) => item.country === comparison)
        if (comparisonIndex === -1) {
          items = [...items.slice(0, rankingLimit - 1), comparisonItem]
        } else {
          items = items.map((item) => ({ ...item, comparison: item.country === comparison }))
        }
      }
    }
    sections.push({ ...section, items })
  }
  return sections.filter((section) => section.items.length > 0)
}

const transitionTrendYear = (year: number) => {
  const svg = d3.select<SVGSVGElement, unknown>('#trend svg')
  const activePoint = svg.select<SVGCircleElement>(`.trend-point[data-year="${year}"]`)
  if (svg.empty() || activePoint.empty()) return

  const activeX = activePoint.attr('cx')
  if (activeX === null) return

  svg.selectAll<SVGLineElement, unknown>('.trend-active-line')
    .attr('data-year', year)
    .interrupt()
    .transition()
    .duration(650)
    .ease(d3.easeCubicInOut)
    .attr('x1', activeX)
    .attr('x2', activeX)

  svg.selectAll<SVGCircleElement, unknown>('.trend-active-ring')
    .each(function () {
      const seriesIndex = this.getAttribute('data-series')
      if (seriesIndex === null) return

      const point = svg.select<SVGCircleElement>(`.trend-point-${seriesIndex}[data-year="${year}"]`)
      if (point.empty()) return

      d3.select(this)
        .attr('data-year', year)
        .interrupt()
        .transition()
        .duration(650)
        .ease(d3.easeCubicInOut)
        .attr('cx', point.attr('cx'))
        .attr('cy', point.attr('cy'))
    })
}

let updatePlaceOptionsFn: (targetFocal?: string) => void = () => {}
let refreshDashboardFn: () => void = () => {}
let selectYearFn: (year: number) => void = () => {}

const render = (records: MigrationRecord[], mapFeatures: MapFeature[], mapNames: Set<string>, animateTrend = false) => {
  const focal = focalSelect.value
  const comparison = comparisonSelect.value
  swapComparisonButton.hidden = levelSelect.value !== 'Country' || comparison === 'None'
  const year = Number(yearSelect.value)
  const direction = directionSelect.value as Direction
  const sex = sexSelect.value
  const connectionLimit = Math.max(1, Math.min(200, Math.floor(Number(connectionLimitInput.value) || 10)))
  const snapshot = records.filter((d) => d.Year === year && d.Sex === sex)
  const snapshotFemale = records.filter((d) => d.Year === year && d.Sex === 'Female')
  const corridors = getVisibleCorridors(records, focal, year, sex, direction, mapNames, comparison, connectionLimit)
  const worldHighlights = focal === 'World' ? getWorldHighlights(records, year, sex, direction, mapNames) : []
  const rankingSections = getRankingSections(records, focal, comparison, year, sex, direction, mapNames)
  const includedCountries = getIncludedCountries(focal, mapFeatures)
  const comparisonIncludedCountries = getIncludedCountries(comparison, mapFeatures)
  const endpointDirections = new Map<string, Set<Corridor['direction']>>()
  const addEndpoint = (country: string, dir: Corridor['direction']) => {
    const dirs = endpointDirections.get(country) ?? new Set<Corridor['direction']>()
    dirs.add(dir)
    endpointDirections.set(country, dirs)
  }
  corridors.forEach((corridor) => {
    addEndpoint(corridor.country, corridor.direction)
    if (mapNames.has(focal)) addEndpoint(focal, corridor.direction)
  })

  const dataFocal = getDataPlaceName(focal)
  const shortFocal = getShortPlaceName(focal)
  d3.select('#subtitle-year').text(String(year))

  const total = (destination: string, origin: string) => snapshot
    .filter((d) => d.Destination === destination && d.Origin === origin)
    .reduce((sum, d) => sum + d['Migrant Stock'], 0)
  const inbound = focal === 'World' ? total('World', 'World') : total(dataFocal, 'World')
  const outbound = focal === 'World' ? total('World', 'World') : total('World', dataFocal)

  const netStock = inbound - outbound
  const netFormatted = (netStock > 0 ? '+' : '') + formatNumber(netStock)
  const netStatus = focal === 'World' ? 'Global net: 0' : (netStock >= 0 ? 'Net destination (+)' : 'Net origin (-)')
  const netClass = netStock > 0 ? 'net-positive' : (netStock < 0 ? 'net-negative' : '')

  // Female share calculation
  const totalFemale = (destination: string, origin: string) => snapshotFemale
    .filter((d) => d.Destination === destination && d.Origin === origin)
    .reduce((sum, d) => sum + d['Migrant Stock'], 0)
  const inboundFemale = focal === 'World' ? totalFemale('World', 'World') : totalFemale(dataFocal, 'World')
  const outboundFemale = focal === 'World' ? totalFemale('World', 'World') : totalFemale('World', dataFocal)
  const femaleInboundPct = inbound > 0 ? Math.round((inboundFemale / inbound) * 100) : null
  const femaleOutboundPct = outbound > 0 ? Math.round((outboundFemale / outbound) * 100) : null
  const femaleInLabel = sex === 'Both sexes' && femaleInboundPct !== null ? ` · ♀ ${femaleInboundPct}% female` : ''
  const femaleOutLabel = sex === 'Both sexes' && femaleOutboundPct !== null ? ` · ♀ ${femaleOutboundPct}% female` : ''

  d3.select('#ranking-title').text(comparison === 'None' ? (direction === 'Both' ? 'Largest connections' : `${direction} connections`) : `${shortFocal} ↔ ${getShortPlaceName(comparison)}`)
  d3.select('#ranking-hint').text(`Stock · ${year}`)

  const topDestRecord = focal === 'World'
    ? snapshot
        .filter((d) => d.Origin === 'World' && d.Destination !== 'World' && isPhysicalPlace(d.Destination, mapNames))
        .sort((a, b) => b['Migrant Stock'] - a['Migrant Stock'])[0]
    : undefined
  const topOrigRecord = focal === 'World'
    ? snapshot
        .filter((d) => d.Destination === 'World' && d.Origin !== 'World' && isPhysicalPlace(d.Origin, mapNames))
        .sort((a, b) => b['Migrant Stock'] - a['Migrant Stock'])[0]
    : undefined
  const topDestName = topDestRecord ? getShortPlaceName(getMapPlaceName(topDestRecord.Destination)) : '—'
  const topOrigName = topOrigRecord ? getShortPlaceName(getMapPlaceName(topOrigRecord.Origin)) : '—'

  const kpisHtml = focal === 'World' ? `
    <div class="kpi"><span>Global migrant stock</span><strong>${formatNumber(inbound)}</strong><small>${year} · ${sex}${femaleInLabel}</small></div>
    <div class="kpi"><span title="${topDestRecord ? getMapPlaceName(topDestRecord.Destination) : 'Top destination'}">Top destination</span><strong>${topDestName}</strong><small>${formatNumber(topDestRecord?.['Migrant Stock'] ?? 0)} immigrants</small></div>
    <div class="kpi"><span title="${topOrigRecord ? getMapPlaceName(topOrigRecord.Origin) : 'Top origin'}">Top origin</span><strong>${topOrigName}</strong><small>${formatNumber(topOrigRecord?.['Migrant Stock'] ?? 0)} emigrants</small></div>
    <div class="kpi"><span>Global share of population</span><strong>~3.6%</strong><small>UN DESA 2024 est.</small></div>
  ` : `
    <div class="kpi"><span title="People living in ${focal}">Living in ${shortFocal}</span><strong>${formatNumber(inbound)}</strong><small>${year} · ${sex}${femaleInLabel}</small></div>
    <div class="kpi"><span title="People born in ${focal} living abroad">Born in ${shortFocal} abroad</span><strong>${formatNumber(outbound)}</strong><small>Stock estimate${femaleOutLabel}</small></div>
    <div class="kpi"><span>Net migrant stock</span><strong class="${netClass}">${netFormatted}</strong><small>${netStatus}</small></div>
    <div class="kpi ${comparison !== 'None' ? 'accent-kpi' : ''}">
      <span>${comparison === 'None' ? 'Visible connections' : 'Comparison'}</span>
      <strong>${comparison === 'None' ? corridors.length : getShortPlaceName(comparison)}</strong>
      <small>${comparison === 'None' ? (direction === 'Both' ? `Top ${connectionLimit} each direction` : `Top ${connectionLimit} (${direction.toLowerCase()})`) : 'Selected pair trend below'}</small>
    </div>
  `
  d3.select('#kpis').html(kpisHtml)

  renderMap(mapFeatures, focal, comparison, direction, includedCountries, comparisonIncludedCountries, endpointDirections, corridors, year, sex, inbound, outbound, worldHighlights, snapshot, mapNames)
  renderRanking(rankingSections, records, focal, year, sex, mapNames)
  if (animateTrend) window.requestAnimationFrame(() => transitionTrendYear(year))
  else renderTrend(records, focal, comparison, direction, sex, year)
}

const renderMap = (
  mapFeatures: MapFeature[],
  focal: string,
  comparison: string,
  direction: Direction,
  includedCountries: Set<string>,
  comparisonIncludedCountries: Set<string>,
  endpointDirections: Map<string, Set<Corridor['direction']>>,
  corridors: Corridor[],
  year: number,
  sex: string,
  inbound: number,
  outbound: number,
  worldHighlights: { country: string; value: number; direction: Corridor['direction'] }[],
  snapshot: MigrationRecord[],
  mapNames: Set<string>,
) => {
  const isComparing = comparison !== 'None' && comparison !== focal && focal !== 'World'
  const dataFocal = getDataPlaceName(focal)
  const dataComparison = getDataPlaceName(comparison)
  const summaryInbound = isComparing
    ? snapshot
        .filter((d) => d.Destination === dataFocal && d.Origin === dataComparison)
        .reduce((sum, d) => sum + d['Migrant Stock'], 0)
    : inbound
  const summaryOutbound = isComparing
    ? snapshot
        .filter((d) => d.Destination === dataComparison && d.Origin === dataFocal)
        .reduce((sum, d) => sum + d['Migrant Stock'], 0)
    : outbound

  const summaryTitle = isComparing ? `${focal} & ${comparison}` : focal
  const summaryContext = isComparing ? `${year} · ${sex} · Bilateral` : `${year} · ${sex}`
  const inboundLabel = isComparing ? `Immigration (from ${comparison})` : 'Immigration'
  const outboundLabel = isComparing ? `Emigration (to ${comparison})` : 'Emigration'

  const node = document.querySelector<HTMLDivElement>('#map')!
  const isGlobe = projectionMode === 'globe'
  const width = node.clientWidth || 700
  const height = Math.max(460, node.clientHeight || 540)
  const radius = Math.min(width * 0.46, height * 0.485)
  const center: [number, number] = [width / 2, height / 2]
  const worldBubbleNote = focal === 'World'
    ? (direction === 'Emigration' ? 'Top origins' : direction === 'Both' ? 'Top destinations (switch Direction for origins)' : 'Top destinations')
    : ''
  const isAggregateFocal = locationMembers[focal] !== undefined
  const isAggregateComparison = isComparing && locationMembers[comparison] !== undefined
  const hasBothDirectionEndpoints = [...endpointDirections.values()].some((directions) => directions.size > 1)
  const mapKeyItems = [
    '<span><i class="map-key-swatch endpoint-immigration"></i>Immigration</span>',
    '<span><i class="map-key-swatch endpoint-emigration"></i>Emigration</span>',
    ...(focal !== 'World' ? [
      `<span><i class="map-key-swatch ${isAggregateFocal ? 'focal-members' : 'focal-place'}"></i>${isAggregateFocal ? 'Focal members' : 'Focal place'}</span>`,
      ...(isComparing ? [`<span><i class="map-key-swatch ${isAggregateComparison ? 'comparison-members' : 'comparison-place'}"></i>${isAggregateComparison ? 'Comparison members' : 'Comparison place'}</span>`] : []),
      ...(hasBothDirectionEndpoints ? ['<span><i class="map-key-swatch both-endpoints"></i>Both-direction endpoints</span>'] : []),
    ] : []),
  ].join('')

  node.innerHTML = `
    <div class="globe-summary" data-focal="${focal}">
      <strong class="summary-place">${summaryTitle}</strong><span class="summary-context">${summaryContext}</span>
      <div><i class="summary-dot immigration"></i><label title="${isComparing ? `Immigration into ${focal} born in ${comparison}` : `Born elsewhere living in ${focal}`}">${inboundLabel}</label><b class="summary-inbound">${formatExact(summaryInbound)}</b></div>
      <div><i class="summary-dot emigration"></i><label title="${isComparing ? `Emigration to ${comparison} born in ${focal}` : `Born in ${focal} living abroad`}">${outboundLabel}</label><b class="summary-outbound">${formatExact(summaryOutbound)}</b></div>
    </div>
    <div class="map-hint-stack" aria-label="Map controls and context">
      <span><strong>${year}</strong> · ${sex}${worldBubbleNote ? ` · ${worldBubbleNote}` : ''}</span>
      <span>${isGlobe ? 'Drag to rotate · scroll to zoom' : '2D planar · drag to pan · scroll to zoom'}</span>
      <span>${focal === 'World' ? 'Click country to focus' : 'Click country to focus · Shift+click to compare'}</span>
    </div>
    <div class="map-context-key" aria-label="Map colour key">${mapKeyItems}</div>
    <div class="map-tooltip" role="status"></div>
  `
  const tooltip = d3.select(node).select<HTMLDivElement>('.map-tooltip')
  const showTooltip = (event: MouseEvent, html: string) => {
    const bounds = node.getBoundingClientRect()
    tooltip.html(html).classed('visible', true)
    const tipNode = tooltip.node()
    const tipW = tipNode?.offsetWidth || 180
    const tipH = tipNode?.offsetHeight || 80
    const relX = event.clientX - bounds.left
    const relY = event.clientY - bounds.top
    const left = relX + 12 + tipW > bounds.width - 8 ? Math.max(8, relX - tipW - 12) : Math.max(8, relX + 12)
    const top = relY + 12 + tipH > bounds.height - 8 ? Math.max(8, relY - tipH - 12) : Math.max(8, relY + 12)
    tooltip.style('left', `${left}px`).style('top', `${top}px`)
  }
  const hideTooltip = () => tooltip.classed('visible', false)
  const svg = d3.select(node).append('svg').attr('viewBox', `0 0 ${width} ${height}`).attr('role', 'img').attr('aria-label', 'World migration connection map')
  const focusFeature = mapFeatures.find((d) => d.properties.name === focal)
  const focus: [number, number] = focusFeature
    ? getCountryCoordinates(focusFeature)
    : locationCoordinates[focal] ?? [0, 0]

  const projection = isGlobe
    ? d3.geoOrthographic().translate(center).scale(radius).rotate([-focus[0], -focus[1]]).clipAngle(90)
    : d3.geoNaturalEarth1().rotate([-focus[0] * 0.25, 0]).fitExtent([[12, 10], [width - 12, height - 10]], { type: 'Sphere' })

  const path = d3.geoPath(projection)
  const defs = svg.append('defs')
  defs.append('clipPath').attr('id', 'globe-clip').append('circle').attr('cx', center[0]).attr('cy', center[1]).attr('r', radius)
  const gradient = defs.append('radialGradient').attr('id', 'globe-shade').attr('cx', '32%').attr('cy', '28%')
  gradient.append('stop').attr('offset', '0%').attr('stop-color', '#f8fbff')
  gradient.append('stop').attr('offset', '78%').attr('stop-color', '#e7f0fa')
  gradient.append('stop').attr('offset', '100%').attr('stop-color', '#c4d5e8')

  const endpointBoth = defs.append('pattern')
    .attr('id', 'endpoint-both')
    .attr('patternUnits', 'userSpaceOnUse')
    .attr('width', 12)
    .attr('height', 12)
  endpointBoth.append('rect').attr('width', 12).attr('height', 12).attr('fill', '#f9c4ad')
  endpointBoth.append('path')
    .attr('d', 'M-3,3 L3,-3 M0,12 L12,0 M9,15 L15,9')
    .attr('stroke', '#b9d5fa')
    .attr('stroke-width', 5)

  const zoomLayer = svg.append('g')
  const globe = zoomLayer.append('g')
  let spherePath: d3.Selection<SVGPathElement, { type: 'Sphere' }, null, undefined> | null = null

  if (isGlobe) {
    globe.attr('clip-path', 'url(#globe-clip)')
    globe.append('circle').attr('class', 'globe-ocean').attr('cx', center[0]).attr('cy', center[1]).attr('r', radius).attr('fill', 'url(#globe-shade)')
  } else {
    spherePath = globe.append('path').datum({ type: 'Sphere' as const }).attr('class', 'flat-sphere-bg').attr('d', path)
  }

  const countryPaths = globe.append('g')
  const graticule = d3.geoGraticule10()
  const graticulePath = globe.append('path').datum(graticule).attr('class', 'graticule')
  const lines = globe.append('g').attr('class', 'corridors')
  const highlightLayer = globe.append('g').attr('class', 'world-highlights')
  const focalPoint = () => projection(focus) as [number, number]
  const positions = () => new Map(mapFeatures.flatMap((d) => d.properties.name ? [[d.properties.name, projection(getCountryCoordinates(d))] as const] : []))

  const redraw = () => {
    if (spherePath) spherePath.attr('d', path)
    graticulePath.attr('d', path)
    countryPaths.selectAll<SVGPathElement, MapFeature>('path.country').data(mapFeatures).join('path')
      .attr('class', (d) => {
        const name = d.properties.name ?? ''
        const endpointTypes = endpointDirections.get(name)
        const endpointClass = endpointTypes
          ? endpointTypes.size > 1
            ? 'endpoint-both'
            : endpointTypes.has('Immigration') ? 'endpoint-immigration' : 'endpoint-emigration'
          : ''
        const selectedClass = name === focal ? 'selected' : name === comparison ? 'comparison-selected' : ''
        return `country ${selectedClass} ${includedCountries.has(name) ? 'included' : ''} ${comparisonIncludedCountries.has(name) ? 'comparison-included' : ''} ${endpointClass}`
      })
      .attr('data-name', (d) => d.properties.name ?? '')
      .attr('d', path)
      .on('mouseenter', (event: MouseEvent, d) => {
        const name = d.properties.name ?? ''
        if (!name) return
        const dataName = getDataPlaceName(name)
        const inVal = snapshot.find((r) => r.Destination === dataName && r.Origin === 'World')?.['Migrant Stock'] ?? 0
        const outVal = snapshot.find((r) => r.Destination === 'World' && r.Origin === dataName)?.['Migrant Stock'] ?? 0
        showTooltip(event, `<strong>${name}</strong><span>${year} · ${sex}</span><div style="margin-top:4px;font-size:11px;">Immigrants: <b>${formatExact(inVal)}</b><br/>Emigrants: <b>${formatExact(outVal)}</b></div><small style="color:#a0aec0;font-size:9px;margin-top:4px;display:block;">${focal === 'World' ? 'Click to focus' : 'Click to focus · Shift+Click to compare'}</small>`)
      })
      .on('mousemove', (event: MouseEvent, d) => {
        const name = d.properties.name ?? ''
        if (!name) return
        const dataName = getDataPlaceName(name)
        const inVal = snapshot.find((r) => r.Destination === dataName && r.Origin === 'World')?.['Migrant Stock'] ?? 0
        const outVal = snapshot.find((r) => r.Destination === 'World' && r.Origin === dataName)?.['Migrant Stock'] ?? 0
        showTooltip(event, `<strong>${name}</strong><span>${year} · ${sex}</span><div style="margin-top:4px;font-size:11px;">Immigrants: <b>${formatExact(inVal)}</b><br/>Emigrants: <b>${formatExact(outVal)}</b></div><small style="color:#a0aec0;font-size:9px;margin-top:4px;display:block;">${focal === 'World' ? 'Click to focus' : 'Click to focus · Shift+Click to compare'}</small>`)
      })
      .on('mouseleave', hideTooltip)
      .on('click', (event: MouseEvent, d) => {
        const name = d.properties.name
        if (!name || !mapNames.has(name)) return
        if (event.shiftKey) {
          if (comparisonSelect.querySelector(`option[value="${name}"]`) || Array.from(comparisonSelect.options).some(o => o.value === name)) {
            comparisonSelect.value = name
            refreshDashboardFn()
          }
        } else {
          levelSelect.value = 'Country'
          updatePlaceOptionsFn(name)
        }
      })

    const points = positions()
    const focalLocation = focalPoint()
    const visibleCenter = projection.invert ? projection.invert(center) as [number, number] : null
    const focalIsVisible = !isGlobe || (visibleCenter !== null && d3.geoDistance(visibleCenter, focus) <= Math.PI / 2)

    lines.selectAll('path').remove()
    highlightLayer.selectAll('*').remove()

    if (focal === 'World') {
      const maxValue = d3.max(worldHighlights, (d) => d.value) ?? 1
      worldHighlights.forEach((highlight) => {
        const highlightFeature = mapFeatures.find((feature) => feature.properties.name === highlight.country)
        const highlightCoordinates = highlightFeature ? getCountryCoordinates(highlightFeature) : null
        if (!highlightCoordinates) return
        if (isGlobe && (!visibleCenter || d3.geoDistance(visibleCenter, highlightCoordinates) > Math.PI / 2)) return
        const point = points.get(highlight.country)
        if (!point) return
        const bubbleLabel = highlight.direction === 'Emigration' ? 'Emigrant stock' : 'Immigrant stock'
        const bubbleColour = highlight.direction === 'Emigration' ? colours.emigration : colours.immigration
        highlightLayer.append('circle')
          .attr('class', 'world-highlight')
          .attr('data-country', highlight.country)
          .attr('data-direction', highlight.direction)
          .attr('cx', point[0])
          .attr('cy', point[1])
          .attr('r', 4 + Math.sqrt(highlight.value / maxValue) * 13)
          .attr('fill', bubbleColour)
          .attr('opacity', 0.95)
          .on('mouseenter', (event: MouseEvent) => {
            showTooltip(event, `<strong>${highlight.country}</strong><span>${bubbleLabel} · ${year}</span><b>${formatExact(highlight.value)}</b>`)
            countryPaths.selectAll<SVGPathElement, MapFeature>('path.country')
              .classed('highlighted', (feat) => feat.properties.name === highlight.country)
            d3.selectAll('.rank-row').classed('dimmed', true)
            d3.selectAll(`.rank-row[data-country="${highlight.country}"][data-direction="${highlight.direction}"]`).classed('dimmed', false).classed('highlighted', true)
          })
          .on('mousemove', (event: MouseEvent) => showTooltip(event, `<strong>${highlight.country}</strong><span>${bubbleLabel} · ${year}</span><b>${formatExact(highlight.value)}</b>`))
          .on('mouseleave', () => {
            hideTooltip()
            countryPaths.selectAll('path.country').classed('highlighted', false)
            d3.selectAll('.rank-row').classed('dimmed', false).classed('highlighted', false)
          })
          .on('click', () => {
            levelSelect.value = 'Country'
            updatePlaceOptionsFn(highlight.country)
          })
      })
    }

    corridors.forEach((corridor) => {
      const targetFeature = mapFeatures.find((feature) => feature.properties.name === corridor.country)
      const targetGeo = targetFeature ? getCountryCoordinates(targetFeature) : locationCoordinates[corridor.country]
      if (!targetGeo) return
      const target = targetFeature ? points.get(corridor.country) : projection(targetGeo) as [number, number]
      if (!target) return
      const midpoint = d3.geoInterpolate(focus, targetGeo)(0.5)
      const longitudeDelta = targetGeo[0] - focus[0]
      const latitudeDelta = targetGeo[1] - focus[1]
      const coordinateDistance = Math.max(1, Math.sqrt(longitudeDelta ** 2 + latitudeDelta ** 2))
      const perpendicularLongitude = -latitudeDelta / coordinateDistance
      const perpendicularLatitude = longitudeDelta / coordinateDistance
      const directionSign = corridor.direction === 'Immigration' ? 1 : -1
      const controlOffset = Math.min(5, Math.max(2.5, coordinateDistance * 0.035)) * directionSign
      const control: [number, number] = [
        midpoint[0] + perpendicularLongitude * controlOffset,
        midpoint[1] + perpendicularLatitude * controlOffset,
      ]
      const firstHalf = d3.geoInterpolate(
        corridor.direction === 'Immigration' ? targetGeo : focus,
        control,
      )
      const secondHalf = d3.geoInterpolate(
        control,
        corridor.direction === 'Immigration' ? focus : targetGeo,
      )
      const arcPoints = d3.range(61).map((step) => step <= 30
        ? firstHalf(step / 30)
        : secondHalf((step - 30) / 30))
      const arcPath = path({ type: 'LineString', coordinates: arcPoints })
      if (!arcPath) return

      lines.append('path')
        .attr('d', arcPath)
        .attr('class', 'corridor-arc')
        .attr('data-country', corridor.country)
        .attr('data-direction', corridor.direction)
        .attr('stroke', corridor.direction === 'Immigration' ? colours.immigration : colours.emigration)
        .attr('stroke-width', Math.max(1.8, Math.sqrt(corridor.value / (d3.max(corridors, (d) => d.value) || 1)) * 7))
        .attr('opacity', 0.85)
        .on('mouseenter', function (event: MouseEvent) {
          showTooltip(event, `<strong>${corridor.country}</strong><span>${corridor.direction} · ${year}</span><b>${formatExact(corridor.value)}</b>`)
          lines.selectAll('.corridor-arc').classed('dimmed', true)
          d3.select(this).classed('dimmed', false).classed('highlighted', true).raise()
          countryPaths.selectAll<SVGPathElement, MapFeature>('path.country')
            .classed('highlighted', (feat) => feat.properties.name === corridor.country)
          d3.selectAll('.rank-row').classed('dimmed', true)
          d3.selectAll(`.rank-row[data-country="${corridor.country}"][data-direction="${corridor.direction}"]`).classed('dimmed', false).classed('highlighted', true)
        })
        .on('mousemove', (event: MouseEvent) => showTooltip(event, `<strong>${corridor.country}</strong><span>${corridor.direction} · ${year}</span><b>${formatExact(corridor.value)}</b>`))
        .on('mouseleave', () => {
          hideTooltip()
          lines.selectAll('.corridor-arc').classed('dimmed', false).classed('highlighted', false)
          countryPaths.selectAll('path.country').classed('highlighted', false)
          d3.selectAll('.rank-row').classed('dimmed', false).classed('highlighted', false)
        })
        .on('click', () => {
          if (mapNames.has(corridor.country)) {
            levelSelect.value = 'Country'
            updatePlaceOptionsFn(corridor.country)
          }
        })
    })

    globe.selectAll('circle.focal-point').remove()
    if (focal !== 'World' && focalIsVisible) globe.append('circle').attr('class', 'focal-point').attr('cx', focalLocation[0]).attr('cy', focalLocation[1]).attr('r', 5)
  }

  redraw()

  const zoom = d3.zoom<SVGSVGElement, unknown>().scaleExtent([0.85, 2.2]).filter((event) => event.type === 'wheel').on('zoom', (event) => {
    const scale = event.transform.k
    zoomLayer.attr('transform', `translate(${center[0] * (1 - scale)},${center[1] * (1 - scale)}) scale(${scale})`)
  })
  svg.call(zoom).on('dblclick.zoom', null)

  const drag = d3.drag<SVGSVGElement, unknown>().on('drag', (event) => {
    const rotation = projection.rotate()
    if (isGlobe) {
      projection.rotate([rotation[0] + event.dx * 0.45, rotation[1] - event.dy * 0.45])
    } else {
      projection.rotate([rotation[0] + event.dx * 0.35, 0])
    }
    redraw()
  })
  svg.call(drag)

  d3.select('#reset-globe').on('click', () => {
    if (isGlobe) {
      projection.rotate([-focus[0], -focus[1]])
    } else {
      projection.rotate([-focus[0] * 0.25, 0])
    }
    svg.transition().duration(350).call(zoom.transform, d3.zoomIdentity)
    redraw()
  })
}

const renderRanking = (
  sections: RankingSection[],
  records: MigrationRecord[],
  focal: string,
  year: number,
  sex: string,
  mapNames: Set<string>,
) => {
  const node = d3.select('#ranking').html('').classed('single-section', sections.length === 1)
  sections.forEach((section) => {
    const sectionNode = node.append('section').attr('class', 'ranking-section')
    sectionNode.append('h3').text(section.title)
    const max = d3.max(section.items, (d) => d.value) ?? 1
    section.items.forEach((d, index) => {
      const row = sectionNode.append('div')
        .attr('class', `rank-row ${d.comparison ? 'comparison-row' : ''}`)
        .attr('data-country', d.country)
        .attr('data-direction', d.direction)

      row.append('span').attr('class', 'rank-number').text(String(d.rank ?? index + 1).padStart(2, '0'))
      const body = row.append('div').attr('class', 'rank-body')

      // Female / Male split calculation for corridor
      const femaleRecord = records.find((r) => r.Year === year && r.Sex === 'Female' && (
        focal === 'World'
          ? (section.direction === 'Immigration'
              ? r.Destination === getDataPlaceName(d.country) && r.Origin === 'World'
              : r.Destination === 'World' && r.Origin === getDataPlaceName(d.country))
          : (section.direction === 'Immigration'
              ? r.Destination === getDataPlaceName(focal) && r.Origin === getDataPlaceName(d.country)
              : r.Origin === getDataPlaceName(focal) && r.Destination === getDataPlaceName(d.country))
      ))
      const femalePct = femaleRecord && d.value > 0 ? Math.round((femaleRecord['Migrant Stock'] / d.value) * 100) : null
      const genderBadge = sex === 'Both sexes' && femalePct !== null
        ? `<span class="gender-tag" title="Female: ${femalePct}%, Male: ${100 - femalePct}%">♀${femalePct}% ♂${100 - femalePct}%</span>`
        : ''

      const tooltipText = focal === 'World'
        ? `${d.country} (click to focus)`
        : d.comparison
          ? `${d.country} (click to remove comparison)`
          : `${d.country} (click to compare with ${focal}, shift-click to focus)`

      body.append('div').attr('class', 'rank-meta').html(`
        <span class="rank-country-label" title="${tooltipText}">
          ${getShortPlaceName(d.country)}${d.comparison ? ' <em>comparison</em>' : ''}${genderBadge}
        </span>
        <b style="color:${d.direction === 'Immigration' ? colours.immigration : colours.emigration}">${formatExact(d.value)}</b>
      `)

      const barWidth = `${(d.value / max) * 100}%`
      const barFill = body.append('div').attr('class', 'bar-track')
        .append('div').attr('class', 'bar-fill')
        .style('width', '0%')
        .style('background', d.direction === 'Immigration' ? colours.immigration : colours.emigration)
      window.requestAnimationFrame(() => barFill.style('width', barWidth))

      // Brushing & linking with map
      row.on('mouseenter', () => {
        d3.selectAll('.rank-row').classed('dimmed', true)
        row.classed('dimmed', false).classed('highlighted', true)
        d3.selectAll<SVGPathElement, unknown>('.corridor-arc').classed('dimmed', true)
        d3.selectAll<SVGPathElement, unknown>(`.corridor-arc[data-country="${d.country}"][data-direction="${d.direction}"]`)
          .classed('dimmed', false)
          .classed('highlighted', true)
          .raise()
        d3.selectAll<SVGCircleElement, unknown>('.world-highlight').attr('opacity', 0.25)
        d3.selectAll<SVGCircleElement, unknown>(`.world-highlight[data-country="${d.country}"][data-direction="${d.direction}"]`)
          .attr('opacity', 1)
          .raise()
        d3.selectAll<SVGPathElement, MapFeature>('path.country')
          .classed('highlighted', (feat) => feat.properties.name === d.country)
      })
      row.on('mouseleave', () => {
        d3.selectAll('.rank-row').classed('dimmed', false).classed('highlighted', false)
        d3.selectAll('.corridor-arc').classed('dimmed', false).classed('highlighted', false)
        d3.selectAll<SVGCircleElement, unknown>('.world-highlight').attr('opacity', 0.95)
        d3.selectAll('path.country').classed('highlighted', false)
      })
      row.on('click', (event: MouseEvent) => {
        if (focal === 'World') {
          if (mapNames.has(d.country)) {
            levelSelect.value = 'Country'
            updatePlaceOptionsFn(d.country)
          }
          return
        }

        if (event.shiftKey) {
          if (mapNames.has(d.country)) {
            levelSelect.value = 'Country'
            updatePlaceOptionsFn(d.country)
          }
        } else {
          if (comparisonSelect.value === d.country) {
            comparisonSelect.value = 'None'
          } else {
            const hasOption = Array.from(comparisonSelect.options).some((o) => o.value === d.country)
            if (hasOption) {
              comparisonSelect.value = d.country
            }
          }
          refreshDashboardFn()
        }
      })
    })
  })
  if (!sections.length) node.append('p').attr('class', 'empty').text('No corridor data is available for this selection.')
}

const renderTrend = (records: MigrationRecord[], focal: string, comparison: string, direction: Direction, sex: string, activeYear: number) => {
  const node = document.querySelector<HTMLDivElement>('#trend')!
  node.innerHTML = ''
  const width = node.clientWidth || 500
  const height = window.innerHeight <= 850 ? 170 : 220
  const margin = { top: 12, right: 24, bottom: 28, left: 50 }
  const tooltip = d3.select(node).append('div').attr('class', 'trend-tooltip').attr('role', 'status')
  const showTooltip = (event: MouseEvent, seriesName: string, point: { year: number; value: number }) => {
    const bounds = node.getBoundingClientRect()
    tooltip
      .html(`<strong>${seriesName}</strong><span>${point.year}</span><b>${formatExact(point.value)}</b>`)
      .classed('visible', true)
    const tipNode = tooltip.node()
    const tipW = tipNode?.offsetWidth || 150
    const relX = event.clientX - bounds.left
    const relY = event.clientY - bounds.top
    const left = relX + 10 + tipW > bounds.width - 4 ? Math.max(4, relX - tipW - 10) : Math.max(4, relX + 10)
    const top = Math.max(48, relY - 8)
    tooltip.style('left', `${left}px`).style('top', `${top}px`)
  }
  const hideTooltip = () => tooltip.classed('visible', false)
  const svg = d3.select(node).append('svg').attr('viewBox', `0 0 ${width} ${height}`)

  const isWorld = focal === 'World'
  const isComparison = !isWorld && comparison !== 'None' && comparison !== focal
  const dataFocal = getDataPlaceName(focal)
  const dataComparison = getDataPlaceName(comparison)
  const shortFocal = getShortPlaceName(focal)
  const shortComp = getShortPlaceName(comparison)

  const seriesFor = (country: string, dir: 'Immigration' | 'Emigration') => years.map((year) => ({
    year,
    value: country === 'World'
      ? records.find((d) => d.Destination === 'World' && d.Origin === 'World' && d.Year === year && d.Sex === sex)?.['Migrant Stock'] ?? 0
      : records.find((d) => (
        dir === 'Immigration'
          ? d.Destination === getDataPlaceName(country) && d.Origin === 'World'
          : d.Destination === 'World' && d.Origin === getDataPlaceName(country)
      ) && d.Year === year && d.Sex === sex)?.['Migrant Stock'] ?? 0,
  }))

  const corridorSeries = (dest: string, orig: string) => years.map((year) => ({
    year,
    value: records.find((d) => d.Destination === dest && d.Origin === orig && d.Year === year && d.Sex === sex)?.['Migrant Stock'] ?? 0,
  }))

  const scopeToggle = d3.select('#trend-scope-toggle')
  let series: TrendSeries[] = []

  if (isComparison) {
    scopeToggle.style('display', 'flex')
    d3.select('#trend-scope-bilateral').classed('active', comparisonTrendMode === 'bilateral')
    d3.select('#trend-scope-totals').classed('active', comparisonTrendMode === 'totals')

    if (comparisonTrendMode === 'bilateral') {
      d3.select('#trend-title').text(`${shortFocal} ↔ ${shortComp}: Bilateral`)
      series = [
        { name: `In ${shortFocal} (from ${shortComp})`, values: corridorSeries(dataFocal, dataComparison), colour: colours.immigration, axis: 'left' },
        { name: `In ${shortComp} (from ${shortFocal})`, values: corridorSeries(dataComparison, dataFocal), colour: colours.emigration, axis: 'left' },
      ]
    } else {
      const totalDir: 'Immigration' | 'Emigration' = direction === 'Emigration' ? 'Emigration' : 'Immigration'
      const totalNoun = totalDir === 'Emigration' ? 'Emigration' : 'Immigration'
      const primaryColour = totalDir === 'Emigration' ? colours.emigration : colours.immigration
      d3.select('#trend-title').text(`${shortFocal} vs ${shortComp}: ${totalNoun}`)
      series = [
        { name: `${shortFocal} (${totalNoun.toLowerCase()})`, values: seriesFor(focal, totalDir), colour: primaryColour, axis: 'left' },
        { name: `${shortComp} (${totalNoun.toLowerCase()})`, values: seriesFor(comparison, totalDir), colour: '#d99a2b', axis: 'left' },
      ]
    }
  } else {
    scopeToggle.style('display', 'none')
    if (isWorld) {
      d3.select('#trend-title').text('Global stock trend (1990–2024)')
      series = [
        { name: 'Global migrant stock', values: seriesFor('World', 'Immigration'), colour: '#172033', axis: 'left' },
      ]
    } else {
      d3.select('#trend-title').text(`${shortFocal} stock trend (1990–2024)`)
      series = [
        { name: `${shortFocal} immigration`, values: seriesFor(focal, 'Immigration'), colour: colours.immigration, axis: 'left' },
        { name: `${shortFocal} emigration`, values: seriesFor(focal, 'Emigration'), colour: colours.emigration, axis: 'left' },
      ]
    }
  }

  // Populate dynamic trend legend
  d3.select('#trend-legend').html(
    series.map((s) => `<span><i class="dot" style="background:${s.colour};"></i>${s.name}</span>`).join('')
  )

  const x = d3.scalePoint<number>().domain(years).range([margin.left, width - margin.right])
  const leftSeries = series.filter((s) => s.axis === 'left')
  const maxValue = d3.max(leftSeries.flatMap((s) => s.values), (d) => d.value) ?? 1
  const y = d3.scaleLinear().domain([0, maxValue === 0 ? 10 : maxValue]).nice().range([height - margin.bottom, margin.top])

  svg.append('g').attr('class', 'grid').attr('transform', `translate(0,${height - margin.bottom})`).call(d3.axisBottom(x).tickFormat(d3.format('d')))
  svg.append('g').attr('class', 'grid left-axis').attr('transform', `translate(${margin.left},0)`).call(d3.axisLeft(y).ticks(4).tickFormat((d) => formatNumber(Number(d))))
  svg.append('text')
    .attr('class', 'trend-axis-label left-axis-label')
    .attr('transform', `translate(14,${height / 2}) rotate(-90)`)
    .text('Migrant stock')

  // Active snapshot year vertical indicator line
  const activeX = x(activeYear)
  if (activeX !== undefined) {
    svg.append('line')
      .attr('class', 'trend-active-line')
      .attr('data-year', activeYear)
      .attr('x1', activeX)
      .attr('x2', activeX)
      .attr('y1', margin.top)
      .attr('y2', height - margin.bottom)
  }

  const line = d3.line<{ year: number; value: number }>().x((d) => x(d.year)!).y((d) => y(d.value)).curve(d3.curveMonotoneX)
  series.forEach((s, idx) => {
    svg.append('path').datum(s.values).attr('class', 'trend-line').attr('d', line).attr('stroke', s.colour)
    svg.selectAll(`.trend-point-${idx}`).data(s.values).join('circle')
      .attr('class', `trend-point trend-point-${idx}`)
      .attr('data-year', (d) => d.year)
      .attr('role', 'button')
      .attr('tabindex', 0)
      .attr('aria-label', (d) => `Show ${d.year} snapshot`)
      .attr('cx', (d) => x(d.year)!)
      .attr('cy', (d) => y(d.value))
      .attr('r', 4)
      .attr('fill', s.colour)
      .on('mouseenter', (event: MouseEvent, d) => showTooltip(event, s.name, d))
      .on('mousemove', (event: MouseEvent, d) => showTooltip(event, s.name, d))
      .on('mouseleave', hideTooltip)
      .on('click', (_event: MouseEvent, d) => selectYearFn(d.year))
      .on('keydown', (event: KeyboardEvent, d) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          selectYearFn(d.year)
        }
      })

    // Highlight outer ring for active snapshot year point
    const activePoint = s.values.find((d) => d.year === activeYear)
    if (activePoint && activeX !== undefined) {
      svg.append('circle')
        .attr('class', 'trend-active-ring')
        .attr('data-series', idx)
        .attr('data-year', activeYear)
        .attr('cx', activeX)
        .attr('cy', y(activePoint.value))
        .attr('r', 7.5)
        .attr('fill', 'none')
        .attr('stroke', s.colour)
        .attr('stroke-width', 2)
    }
  })
}

loadData().then(({ records, map }) => {
  const mapNames = new Set(map.flatMap((d) => d.properties.name ? [d.properties.name] : []))
  const allNames = [...new Set(records.flatMap((d) => [d.Destination, d.Origin]))]
  const recordNameByCode = new Map<string, string>()
  records.forEach((record) => {
    const destCode = Number(record['Destination Code'])
    const origCode = Number(record['Origin Code'])
    if (!Number.isNaN(destCode)) recordNameByCode.set(String(destCode), record.Destination)
    if (!Number.isNaN(origCode)) recordNameByCode.set(String(origCode), record.Origin)
  })
  countryDataNames = Object.fromEntries(map.flatMap((mapFeature) => {
    const mapName = mapFeature.properties.name
    const featureCode = mapFeature.id === undefined ? NaN : Number(mapFeature.id)
    const dataName = Number.isNaN(featureCode) ? undefined : recordNameByCode.get(String(featureCode))
    return mapName && dataName ? [[mapName, dataName]] : []
  }))
  mapPlaceNames = Object.fromEntries([
    ...Object.entries(dataPlaceNames).map(([uiName, dataName]) => [dataName, uiName]),
    ...Object.entries(countryDataNames).map(([mapName, dataName]) => [dataName, mapName]),
  ])
  const countries = [...mapNames]
    .filter((name) => allNames.includes(getDataPlaceName(name)))
    .sort()

  const partnerPlaces = new Map<string, Set<string>>()
  records.forEach((record) => {
    if (record['Migrant Stock'] > 0) {
      const dest = record.Destination
      const orig = record.Origin
      if (!partnerPlaces.has(dest)) partnerPlaces.set(dest, new Set())
      if (!partnerPlaces.has(orig)) partnerPlaces.set(orig, new Set())
      partnerPlaces.get(dest)!.add(orig)
      partnerPlaces.get(orig)!.add(dest)
    }
  })

  const optionsForLevel = (level: LocationLevel) => {
    if (level === 'World') return ['World']
    if (level === 'Country') return countries
    if (level === 'Region') return regions
    if (level === 'Continent') return continents
    return []
  }

  const updateComparisonOptions = (preserveCurrent = false) => {
    const level = levelSelect.value as LocationLevel
    if (level === 'World') {
      comparisonSelect.innerHTML = '<option value="None">None</option>'
      comparisonSelect.value = 'None'
      return
    }

    const currentFocal = focalSelect.value
    const dataFocal = getDataPlaceName(currentFocal)
    const validDataPartners = partnerPlaces.get(dataFocal) ?? new Set<string>()
    const options = optionsForLevel(level)

    const validOptions = options.filter(
      (place) => place !== currentFocal && validDataPartners.has(getDataPlaceName(place))
    )

    const prevComparison = comparisonSelect.value
    comparisonSelect.innerHTML = '<option value="None">None</option>' + validOptions.map((place) => `<option value="${place}">${place}</option>`).join('')

    if (preserveCurrent && prevComparison !== 'None' && validOptions.includes(prevComparison)) {
      comparisonSelect.value = prevComparison
    } else {
      comparisonSelect.value = 'None'
    }
  }

  const updatePlaceOptions = (targetFocal?: string) => {
    const level = levelSelect.value as LocationLevel
    const options = optionsForLevel(level)
    const isWorld = level === 'World'
    controls.classList.toggle('world-controls', isWorld)
    comparisonControl.hidden = isWorld
    connectionLimitControl.hidden = isWorld
    focalSelect.innerHTML = options.map((place) => `<option value="${place}">${place}</option>`).join('')
    focalSelect.value = targetFocal && options.includes(targetFocal) ? targetFocal : options[0]
    updateComparisonOptions(false)
    render(records, map, mapNames)
  }

  const refreshDashboard = () => render(records, map, mapNames)
  updatePlaceOptionsFn = updatePlaceOptions
  refreshDashboardFn = refreshDashboard

  levelSelect.addEventListener('change', () => updatePlaceOptions())
  focalSelect.addEventListener('change', () => {
    updateComparisonOptions(false)
    refreshDashboard()
  })

  // Projection toggle listeners
  d3.select('#proj-globe').on('click', () => {
    if (projectionMode !== 'globe') {
      projectionMode = 'globe'
      d3.select('#proj-globe').classed('active', true)
      d3.select('#proj-flat').classed('active', false)
      d3.select('#map-heading-eyebrow').text('Connection Globe')
      refreshDashboard()
    }
  })
  d3.select('#proj-flat').on('click', () => {
    if (projectionMode !== 'flat') {
      projectionMode = 'flat'
      d3.select('#proj-flat').classed('active', true)
      d3.select('#proj-globe').classed('active', false)
      d3.select('#map-heading-eyebrow').text('Global Connection Map')
      refreshDashboard()
    }
  })

  // Comparison trend mode toggle listeners
  d3.select('#trend-scope-bilateral').on('click', () => {
    if (comparisonTrendMode !== 'bilateral') {
      comparisonTrendMode = 'bilateral'
      refreshDashboard()
    }
  })
  d3.select('#trend-scope-totals').on('click', () => {
    if (comparisonTrendMode !== 'totals') {
      comparisonTrendMode = 'totals'
      refreshDashboard()
    }
  })

  // Play / Pause Animation Timer
  let playInterval: number | null = null

  const updatePlayButtonText = (year: number) => {
    const playBtn = d3.select('#play-years')
    if (playInterval === null) {
      playBtn.text(year === years[years.length - 1] ? '↺ Replay' : '▶ Play').classed('playing', false)
    }
  }

  const togglePlay = () => {
    const playBtn = d3.select('#play-years')
    if (playInterval !== null) {
      clearInterval(playInterval)
      playInterval = null
      updatePlayButtonText(Number(yearSelect.value))
    } else {
      let currentYear = Number(yearSelect.value)
      if (currentYear >= years[years.length - 1]) {
        currentYear = years[0]
        yearSelect.value = String(currentYear)
        d3.selectAll('#year-buttons button').classed('active', false)
        d3.select(`#year-buttons button[data-year="${currentYear}"]`).classed('active', true)
        render(records, map, mapNames, true)
      }

      playBtn.text('⏸ Pause').classed('playing', true)
      playInterval = window.setInterval(() => {
        const activeYear = Number(yearSelect.value)
        const currentIndex = years.indexOf(activeYear)
        const nextIndex = currentIndex + 1

        if (nextIndex >= years.length) {
          clearInterval(playInterval!)
          playInterval = null
          updatePlayButtonText(years[years.length - 1])
          return
        }

        const nextYear = years[nextIndex]
        yearSelect.value = String(nextYear)
        d3.selectAll('#year-buttons button').classed('active', false)
        d3.select(`#year-buttons button[data-year="${nextYear}"]`).classed('active', true)

        if (nextIndex === years.length - 1) {
          clearInterval(playInterval!)
          playInterval = null
          updatePlayButtonText(nextYear)
        }

        render(records, map, mapNames, true)
      }, 1200)
    }
  }
  d3.select('#play-years').on('click', togglePlay)

  selectYearFn = (year: number) => {
    if (playInterval !== null) {
      clearInterval(playInterval)
      playInterval = null
    }
    yearSelect.value = String(year)
    d3.selectAll('#year-buttons button').classed('active', false)
    d3.select(`#year-buttons button[data-year="${year}"]`).classed('active', true)
    updatePlayButtonText(year)
    render(records, map, mapNames, true)
  }

  d3.select('#swap-comparison').on('click', () => {
    const currentFocal = focalSelect.value
    const currentComparison = comparisonSelect.value
    if (currentComparison === 'None') return

    focalSelect.value = currentComparison
    updateComparisonOptions(false)
    const canSwap = Array.from(comparisonSelect.options).some((option) => option.value === currentFocal)
    if (!canSwap) {
      focalSelect.value = currentFocal
      updateComparisonOptions(false)
      comparisonSelect.value = currentComparison
      return
    }
    comparisonSelect.value = currentFocal
    refreshDashboard()
  })

  d3.selectAll('#year-buttons button').on('click', function () {
    const button = d3.select(this)
    const selectedYear = Number(button.attr('data-year') ?? '2024')
    selectYearFn(selectedYear)
  })

  d3.selectAll('#direction-buttons button').on('click', function () {
    const button = d3.select(this)
    directionSelect.value = button.attr('data-direction') ?? 'Both'
    d3.selectAll('#direction-buttons button').classed('active', false)
    button.classed('active', true)
    render(records, map, mapNames)
  })

  ;[comparisonSelect, yearSelect, directionSelect, sexSelect, connectionLimitInput].forEach((control) => {
    control.addEventListener('change', refreshDashboard)
    control.addEventListener('input', refreshDashboard)
  })

  let resizeTimer: number | null = null
  let lastWidth = window.innerWidth
  let lastHeight = window.innerHeight
  window.addEventListener('resize', () => {
    if (Math.abs(window.innerWidth - lastWidth) < 16 && Math.abs(window.innerHeight - lastHeight) < 16) return
    if (resizeTimer !== null) clearTimeout(resizeTimer)
    resizeTimer = window.setTimeout(() => {
      lastWidth = window.innerWidth
      lastHeight = window.innerHeight
      refreshDashboard()
    }, 150)
  })

  updatePlaceOptions()
}).catch((error: unknown) => {
  document.querySelector<HTMLDivElement>('#app')!.innerHTML = `<main class="error"><h1>Could not load the migration data</h1><p>${error instanceof Error ? error.message : 'Unknown error'}</p><p>Make sure the app is running through Vite with <code>npm run dev</code>.</p></main>`
})
