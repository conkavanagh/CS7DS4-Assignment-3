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
const colours = { immigration: '#f08a5d', emigration: '#2f80ed' }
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
let countryDataNames: Record<string, string> = {}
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
  'Southern Europe': new Set(['Albania', 'Andorra', 'Bosnia and Herz.', 'Croatia', 'Greece', 'Italy', 'Kosovo', 'Macedonia', 'Malta', 'Montenegro', 'Portugal', 'Serbia', 'Slovenia', 'Spain', 'Turkey']),
  'Western Africa': new Set(['Benin', 'Burkina Faso', 'Côte d\'Ivoire', 'CÃ´te d’Ivoire', 'Gambia', 'Ghana', 'Guinea', 'Guinea-Bissau', 'Liberia', 'Mali', 'Mauritania', 'Niger', 'Nigeria', 'Senegal', 'Sierra Leone', 'Togo']),
  'Western Asia': new Set(['Armenia', 'Azerbaijan', 'Bahrain', 'Cyprus', 'Georgia', 'Iraq', 'Israel', 'Jordan', 'Kuwait', 'Lebanon', 'Oman', 'Palestine', 'Qatar', 'Saudi Arabia', 'Syria', 'United Arab Emirates', 'Yemen']),
  'Western Europe': new Set(['Austria', 'Belgium', 'France', 'Germany', 'Liechtenstein', 'Luxembourg', 'Monaco', 'Netherlands', 'Switzerland']),
}

let projectionMode: ProjectionMode = 'globe'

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

document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  <main class="dashboard">
    <header class="masthead">
      <div>
        <h1>Migration connections</h1>
        <p class="subtitle">International migrant stock 2024: Where people live abroad, and where people living in a place were born.</p>
      </div>
      <div class="legend"><span><i class="dot immigration"></i>Immigration</span><span><i class="dot emigration"></i>Emigration</span></div>
    </header>
    <section class="controls" aria-label="Dashboard controls">
      <div class="controls-row controls-row-top">
        <label>Geographic level<select id="level"><option>World</option><option>Country</option><option>Region</option><option>Continent</option></select></label>
        <label>Focal place<select id="focal"></select></label>
        <label id="comparison-control">Compare with<select id="comparison"></select></label>
        <label id="connection-limit-control">Lines per direction<input id="connection-limit" type="number" min="1" max="200" step="1" value="10" inputmode="numeric"></label>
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
    <section class="content-grid">
      <article class="panel map-panel">
        <div class="panel-heading">
          <div><p class="eyebrow" id="map-heading-eyebrow">Connection Globe</p></div>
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
      <article class="panel ranking-panel">
        <div class="panel-heading">
          <div>
            <p class="eyebrow">Ranked Corridors</p>
            <h2 id="ranking-title">Largest connections</h2>
          </div>
          <span class="hint" id="ranking-hint">Stock · ${years[years.length - 1]}</span>
        </div>
        <div id="ranking" class="ranking"></div>
      </article>
      <article class="panel trend-panel">
        <div class="panel-heading">
          <div>
            <p class="eyebrow">Change Over Time</p>
            <h2 id="trend-title">Migration stock trend</h2>
          </div>
        </div>
        <div id="trend" class="trend"></div>
      </article>
    </section>
    <footer>
      <span>Stock counts people living outside their country of birth; they are not migration flows.</span>
      <span>Source: United Nations DESA, 2024</span>
    </footer>
  </main>
`

const focalSelect = document.querySelector<HTMLSelectElement>('#focal')!
const levelSelect = document.querySelector<HTMLSelectElement>('#level')!
const controls = document.querySelector<HTMLElement>('.controls')!
const comparisonSelect = document.querySelector<HTMLSelectElement>('#comparison')!
const comparisonControl = document.querySelector<HTMLLabelElement>('#comparison-control')!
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

const isPhysicalPlace = (name: string, mapNames: Set<string>) => mapNames.has(name)

const getCorridors = (records: MigrationRecord[], focal: string, year: number, sex: string, direction: Direction, mapNames: Set<string>): Corridor[] => {
  if (focal === 'World') {
    return records
      .filter((d) => d.Destination === 'World' && isPhysicalPlace(d.Origin, mapNames) && d.Year === year && d.Sex === sex)
      .sort((a, b) => b['Migrant Stock'] - a['Migrant Stock'])
      .slice(0, 10)
      .map((d) => ({ country: d.Origin, value: d['Migrant Stock'], direction: 'Immigration' }))
  }
  const dataFocal = getDataPlaceName(focal)
  const inbound = direction === 'Emigration' ? [] : records
    .filter((d) => d.Destination === dataFocal && isPhysicalPlace(d.Origin, mapNames) && isOutsideSelectedAggregate(d.Origin, focal) && d.Year === year && d.Sex === sex)
    .sort((a, b) => b['Migrant Stock'] - a['Migrant Stock'])
    .slice(0, 5)
    .map((d, index) => ({ country: d.Origin, value: d['Migrant Stock'], direction: 'Immigration' as const, rank: index + 1 }))
  const outbound = direction === 'Immigration' ? [] : records
    .filter((d) => d.Origin === dataFocal && isPhysicalPlace(d.Destination, mapNames) && isOutsideSelectedAggregate(d.Destination, focal) && d.Year === year && d.Sex === sex)
    .sort((a, b) => b['Migrant Stock'] - a['Migrant Stock'])
    .slice(0, 5)
    .map((d, index) => ({ country: d.Destination, value: d['Migrant Stock'], direction: 'Emigration' as const, rank: index + 1 }))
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
      .map((d) => ({ country: d.Origin, value: d['Migrant Stock'], direction: 'Immigration' as const }))
  }
  const dataFocal = getDataPlaceName(focal)
  const inbound = direction === 'Emigration' ? [] : records
    .filter((d) => d.Destination === dataFocal && isPhysicalPlace(d.Origin, mapNames) && isOutsideSelectedAggregate(d.Origin, focal) && d.Year === year && d.Sex === sex)
    .sort((a, b) => b['Migrant Stock'] - a['Migrant Stock'])
    .slice(0, connectionLimit)
    .map((d) => ({ country: d.Origin, value: d['Migrant Stock'], direction: 'Immigration' as const }))
  const outbound = direction === 'Immigration' ? [] : records
    .filter((d) => d.Origin === dataFocal && isPhysicalPlace(d.Destination, mapNames) && isOutsideSelectedAggregate(d.Destination, focal) && d.Year === year && d.Sex === sex)
    .sort((a, b) => b['Migrant Stock'] - a['Migrant Stock'])
    .slice(0, connectionLimit)
    .map((d) => ({ country: d.Destination, value: d['Migrant Stock'], direction: 'Emigration' as const }))
  return [...inbound, ...outbound].sort((a, b) => b.value - a.value)
}

const getVisibleCorridors = (records: MigrationRecord[], focal: string, year: number, sex: string, direction: Direction, mapNames: Set<string>, comparison: string, connectionLimit: number): Corridor[] => {
  if (comparison !== 'None') return getComparisonCorridors(records, focal, comparison, year, sex, direction)
  if (focal === 'World') return []
  return getAllVisibleCorridors(records, focal, year, sex, direction, mapNames, connectionLimit)
}

const getWorldHighlights = (records: MigrationRecord[], year: number, sex: string, mapNames: Set<string>) => records
  .filter((d) => d.Origin === 'World' && d.Destination !== 'World' && isPhysicalPlace(d.Destination, mapNames) && d.Year === year && d.Sex === sex)
  .sort((a, b) => b['Migrant Stock'] - a['Migrant Stock'])
  .slice(0, 12)
  .map((d) => ({ country: d.Destination, value: d['Migrant Stock'] }))

const getRankingSections = (records: MigrationRecord[], focal: string, comparison: string, year: number, sex: string, direction: Direction, mapNames: Set<string>): RankingSection[] => {
  if (focal === 'World') return [{ title: 'Where people come from', direction: 'Immigration', items: getCorridors(records, focal, year, sex, direction, mapNames) }]
  const all = getCorridors(records, focal, year, sex, direction, mapNames)
  const sections: RankingSection[] = []
  for (const section of [
    { title: `People from ${focal} live abroad`, direction: 'Emigration' as const },
    { title: `People in ${focal} come from`, direction: 'Immigration' as const },
  ]) {
    let items = all.filter((item) => item.direction === section.direction).slice(0, 5)
    if (comparison !== 'None') {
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
                ? candidate.Destination === dataFocal && isPhysicalPlace(candidate.Origin, mapNames) && isOutsideSelectedAggregate(candidate.Origin, focal)
                : candidate.Origin === dataFocal && isPhysicalPlace(candidate.Destination, mapNames) && isOutsideSelectedAggregate(candidate.Destination, focal)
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
      if (comparisonItem && !items.some((item) => item.country === comparison)) {
        items = [...items, comparisonItem]
      } else {
        items = items.map((item) => ({ ...item, comparison: item.country === comparison }))
      }
    }
    sections.push({ ...section, items })
  }
  return sections.filter((section) => section.items.length > 0)
}

let updatePlaceOptionsFn: (targetFocal?: string) => void = () => {}
let refreshDashboardFn: () => void = () => {}

const render = (records: MigrationRecord[], mapFeatures: MapFeature[], mapNames: Set<string>) => {
  const focal = focalSelect.value
  const comparison = comparisonSelect.value
  const year = Number(yearSelect.value)
  const direction = directionSelect.value as Direction
  const sex = sexSelect.value
  const connectionLimit = Math.max(1, Math.min(200, Math.floor(Number(connectionLimitInput.value) || 10)))
  const snapshot = records.filter((d) => d.Year === year && d.Sex === sex)
  const snapshotFemale = records.filter((d) => d.Year === year && d.Sex === 'Female')
  const corridors = getVisibleCorridors(records, focal, year, sex, direction, mapNames, comparison, connectionLimit)
  const worldHighlights = focal === 'World' ? getWorldHighlights(records, year, sex, mapNames) : []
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
  const total = (destination: string, origin: string) => snapshot
    .filter((d) => d.Destination === destination && d.Origin === origin)
    .reduce((sum, d) => sum + d['Migrant Stock'], 0)
  const inbound = focal === 'World' ? total('World', 'World') : total(dataFocal, 'World')
  const outbound = focal === 'World' ? total('World', 'World') : total('World', dataFocal)

  // Derived attribute: Net migrant stock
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

  d3.select('#ranking-title').text(comparison === 'None' ? (direction === 'Both' ? 'Largest connections' : `${direction} connections`) : `${focal} ↔ ${comparison}`)
  d3.select('#ranking-hint').text(`Stock · ${year}`)

  const kpisHtml = focal === 'World' ? `
    <div class="kpi"><span>Global migrant stock</span><strong>${formatNumber(inbound)}</strong><small>${year} · ${sex}${femaleInLabel}</small></div>
    <div class="kpi"><span>Top destination</span><strong>United States</strong><small>${formatNumber(snapshot.find((d) => d.Destination === 'United States of America' && d.Origin === 'World')?.['Migrant Stock'] ?? 0)} immigrants</small></div>
    <div class="kpi"><span>Top origin</span><strong>India</strong><small>${formatNumber(snapshot.find((d) => d.Destination === 'World' && d.Origin === 'India')?.['Migrant Stock'] ?? 0)} emigrants</small></div>
    <div class="kpi"><span>Global share of population</span><strong>~3.6%</strong><small>UN DESA 2024</small></div>
  ` : `
    <div class="kpi"><span>People living in ${focal}</span><strong>${formatNumber(inbound)}</strong><small>${year} · ${sex}${femaleInLabel}</small></div>
    <div class="kpi"><span>People born in ${focal} abroad</span><strong>${formatNumber(outbound)}</strong><small>Stock estimate${femaleOutLabel}</small></div>
    <div class="kpi"><span>Net migrant stock</span><strong class="${netClass}">${netFormatted}</strong><small>${netStatus}</small></div>
    <div class="kpi ${comparison !== 'None' ? 'accent-kpi' : ''}">
      <span>${comparison === 'None' ? 'Visible connections' : 'Comparison'}</span>
      <strong>${comparison === 'None' ? corridors.length : comparison}</strong>
      <small>${comparison === 'None' ? `Top ${connectionLimit} each direction` : 'Selected pair trend below'}</small>
    </div>
  `
  d3.select('#kpis').html(kpisHtml)

  renderMap(mapFeatures, focal, comparison, includedCountries, comparisonIncludedCountries, endpointDirections, corridors, year, sex, inbound, outbound, worldHighlights, snapshot, mapNames)
  renderRanking(rankingSections, records, focal, year, sex, mapNames)
  renderTrend(records, focal, comparison, sex)
}

const renderMap = (
  mapFeatures: MapFeature[],
  focal: string,
  comparison: string,
  includedCountries: Set<string>,
  comparisonIncludedCountries: Set<string>,
  endpointDirections: Map<string, Set<Corridor['direction']>>,
  corridors: Corridor[],
  year: number,
  sex: string,
  inbound: number,
  outbound: number,
  worldHighlights: { country: string; value: number }[],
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
  node.innerHTML = `
    <div class="globe-summary" data-focal="${focal}">
      <strong class="summary-place">${summaryTitle}</strong><span class="summary-context">${summaryContext}</span>
      <div><i class="summary-dot immigration"></i><label title="${isComparing ? `Immigration into ${focal} born in ${comparison}` : `Born elsewhere living in ${focal}`}">${inboundLabel}</label><b class="summary-inbound">${formatExact(summaryInbound)}</b></div>
      <div><i class="summary-dot emigration"></i><label title="${isComparing ? `Emigration to ${comparison} born in ${focal}` : `Born in ${focal} living abroad`}">${outboundLabel}</label><b class="summary-outbound">${formatExact(summaryOutbound)}</b></div>
    </div>
    <div class="map-tooltip" role="status"></div>
  `
  const tooltip = d3.select(node).select<HTMLDivElement>('.map-tooltip')
  const showTooltip = (event: MouseEvent, html: string) => {
    const bounds = node.getBoundingClientRect()
    tooltip.html(html)
      .style('left', `${event.clientX - bounds.left + 12}px`)
      .style('top', `${event.clientY - bounds.top + 12}px`)
      .classed('visible', true)
  }
  const hideTooltip = () => tooltip.classed('visible', false)
  const isGlobe = projectionMode === 'globe'
  const width = node.clientWidth || 700
  const height = 470
  const radius = Math.min(width, height) * 0.43
  const center: [number, number] = [width / 2, height / 2]
  const svg = d3.select(node).append('svg').attr('viewBox', `0 0 ${width} ${height}`).attr('role', 'img').attr('aria-label', 'World migration connection map')
  const focusFeature = mapFeatures.find((d) => d.properties.name === focal)
  const focus: [number, number] = focusFeature
    ? getCountryCoordinates(focusFeature)
    : locationCoordinates[focal] ?? [0, 0]

  const projection = isGlobe
    ? d3.geoOrthographic().translate(center).scale(radius).rotate([-focus[0], -focus[1]]).clipAngle(90)
    : d3.geoNaturalEarth1().translate(center).scale(radius * 0.98).rotate([-focus[0] * 0.25, 0])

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
        showTooltip(event, `<strong>${name}</strong><span>${year} · ${sex}</span><div style="margin-top:4px;font-size:11px;">Immigrants: <b>${formatExact(inVal)}</b><br/>Emigrants: <b>${formatExact(outVal)}</b></div><small style="color:#a0aec0;font-size:9px;margin-top:4px;display:block;">Click to focus · Shift+Click to compare</small>`)
      })
      .on('mousemove', (event: MouseEvent, d) => {
        const name = d.properties.name ?? ''
        if (!name) return
        const dataName = getDataPlaceName(name)
        const inVal = snapshot.find((r) => r.Destination === dataName && r.Origin === 'World')?.['Migrant Stock'] ?? 0
        const outVal = snapshot.find((r) => r.Destination === 'World' && r.Origin === dataName)?.['Migrant Stock'] ?? 0
        showTooltip(event, `<strong>${name}</strong><span>${year} · ${sex}</span><div style="margin-top:4px;font-size:11px;">Immigrants: <b>${formatExact(inVal)}</b><br/>Emigrants: <b>${formatExact(outVal)}</b></div><small style="color:#a0aec0;font-size:9px;margin-top:4px;display:block;">Click to focus · Shift+Click to compare</small>`)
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
        highlightLayer.append('circle')
          .attr('class', 'world-highlight')
          .attr('cx', point[0])
          .attr('cy', point[1])
          .attr('r', 4 + Math.sqrt(highlight.value / maxValue) * 13)
          .attr('fill', '#d96b43')
          .attr('opacity', 0.95)
          .on('mouseenter', (event: MouseEvent) => showTooltip(event, `<strong>${highlight.country}</strong><span>Immigrant stock · ${year}</span><b>${formatExact(highlight.value)}</b>`))
          .on('mousemove', (event: MouseEvent) => showTooltip(event, `<strong>${highlight.country}</strong><span>Immigrant stock · ${year}</span><b>${formatExact(highlight.value)}</b>`))
          .on('mouseleave', hideTooltip)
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

    svg.select('text.map-label').remove()
    svg.append('text').attr('class', 'map-label').attr('x', 18).attr('y', height - 16)
      .text(isGlobe
        ? `${year} · ${sex} · drag to rotate · scroll to zoom · click country to focus`
        : `${year} · ${sex} · 2D planar projection · drag to pan · click country to focus`)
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
      projection.rotate([0, 0])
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
  const node = d3.select('#ranking').html('')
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
        section.direction === 'Immigration'
          ? r.Destination === getDataPlaceName(focal) && r.Origin === getDataPlaceName(d.country)
          : r.Origin === getDataPlaceName(focal) && r.Destination === getDataPlaceName(d.country)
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
          ${d.country}${d.comparison ? ' <em>comparison</em>' : ''}${genderBadge}
        </span>
        <b style="color:${d.direction === 'Immigration' ? colours.immigration : colours.emigration}">${formatExact(d.value)}</b>
      `)

      body.append('div').attr('class', 'bar-track')
        .append('div').attr('class', 'bar-fill')
        .style('width', `${(d.value / max) * 100}%`)
        .style('background', d.direction === 'Immigration' ? colours.immigration : colours.emigration)

      // Brushing & linking with map
      row.on('mouseenter', () => {
        d3.selectAll('.rank-row').classed('dimmed', true)
        row.classed('dimmed', false).classed('highlighted', true)
        d3.selectAll<SVGPathElement, unknown>('.corridor-arc').classed('dimmed', true)
        d3.selectAll<SVGPathElement, unknown>(`.corridor-arc[data-country="${d.country}"][data-direction="${d.direction}"]`)
          .classed('dimmed', false)
          .classed('highlighted', true)
          .raise()
        d3.selectAll<SVGPathElement, MapFeature>('path.country')
          .classed('highlighted', (feat) => feat.properties.name === d.country)
      })
      row.on('mouseleave', () => {
        d3.selectAll('.rank-row').classed('dimmed', false).classed('highlighted', false)
        d3.selectAll('.corridor-arc').classed('dimmed', false).classed('highlighted', false)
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

const renderTrend = (records: MigrationRecord[], focal: string, comparison: string, sex: string) => {
  const node = document.querySelector<HTMLDivElement>('#trend')!
  node.innerHTML = ''
  const width = node.clientWidth || 700
  const height = 220
  const margin = { top: 12, right: 24, bottom: 30, left: 52 }
  const tooltip = d3.select(node).append('div').attr('class', 'trend-tooltip').attr('role', 'status')
  const showTooltip = (event: MouseEvent, seriesName: string, point: { year: number; value: number }) => {
    const bounds = node.getBoundingClientRect()
    tooltip
      .html(`<strong>${seriesName}</strong><span>${point.year}</span><b>${formatExact(point.value)}</b>`)
      .style('left', `${event.clientX - bounds.left + 10}px`)
      .style('top', `${event.clientY - bounds.top - 8}px`)
      .classed('visible', true)
  }
  const hideTooltip = () => tooltip.classed('visible', false)
  const svg = d3.select(node).append('svg').attr('viewBox', `0 0 ${width} ${height}`)
  const seriesFor = (country: string, direction: 'Immigration' | 'Emigration') => years.map((year) => ({
    year,
    value: country === 'World'
      ? records.find((d) => d.Destination === 'World' && d.Origin === 'World' && d.Year === year && d.Sex === sex)?.['Migrant Stock'] ?? 0
      : records.find((d) => (
        direction === 'Immigration'
          ? d.Destination === getDataPlaceName(country) && d.Origin === 'World'
          : d.Destination === 'World' && d.Origin === getDataPlaceName(country)
      ) && d.Year === year && d.Sex === sex)?.['Migrant Stock'] ?? 0,
  }))
  const isComparison = comparison !== 'None'
  const series: TrendSeries[] = isComparison
    ? [
      { name: focal, values: seriesFor(focal, 'Immigration'), colour: colours.immigration, axis: 'left' },
      { name: comparison, values: seriesFor(comparison, 'Immigration'), colour: '#8b5cf6', axis: 'left' },
    ]
    : [
      { name: `${focal} immigration`, values: seriesFor(focal, 'Immigration'), colour: colours.immigration, axis: 'left' },
      { name: `${focal} emigration`, values: seriesFor(focal, 'Emigration'), colour: colours.emigration, axis: 'left' },
    ]

  if (isComparison) {
    d3.select('#trend-title').text(`${focal} vs ${comparison}: Immigration Stock Trend`)
  } else {
    d3.select('#trend-title').text(`${focal} Migration Stock Trend (1990–2024)`)
  }

  const x = d3.scalePoint<number>().domain(years).range([margin.left, width - margin.right])
  const leftSeries = series.filter((s) => s.axis === 'left')
  const y = d3.scaleLinear().domain([0, d3.max(leftSeries.flatMap((s) => s.values), (d) => d.value) ?? 1]).nice().range([height - margin.bottom, margin.top])
  svg.append('g').attr('class', 'grid').attr('transform', `translate(0,${height - margin.bottom})`).call(d3.axisBottom(x).tickFormat(d3.format('d')))
  svg.append('g').attr('class', 'grid left-axis').attr('transform', `translate(${margin.left},0)`).call(d3.axisLeft(y).ticks(4).tickFormat((d) => formatNumber(Number(d))))
  svg.append('text')
    .attr('class', 'trend-axis-label left-axis-label')
    .attr('transform', `translate(14,${height / 2}) rotate(-90)`)
    .text('Migrant stock')
  const line = d3.line<{ year: number; value: number }>().x((d) => x(d.year)!).y((d) => y(d.value)).curve(d3.curveMonotoneX)
  series.forEach((s) => {
    svg.append('path').datum(s.values).attr('class', 'trend-line').attr('d', line).attr('stroke', s.colour)
    svg.selectAll(`.trend-point-${series.indexOf(s)}`).data(s.values).join('circle')
      .attr('class', `trend-point trend-point-${series.indexOf(s)}`)
      .attr('cx', (d) => x(d.year)!)
      .attr('cy', (d) => y(d.value))
      .attr('r', 4)
      .attr('fill', s.colour)
      .on('mouseenter', (event: MouseEvent, d) => showTooltip(event, s.name, d))
      .on('mousemove', (event: MouseEvent, d) => showTooltip(event, s.name, d))
      .on('mouseleave', hideTooltip)
  })
}

loadData().then(({ records, map }) => {
  const mapNames = new Set(map.flatMap((d) => d.properties.name ? [d.properties.name] : []))
  const allNames = [...new Set(records.flatMap((d) => [d.Destination, d.Origin]))]
  const recordNameByCode = new Map<string, string>()
  records.forEach((record) => {
    recordNameByCode.set(record['Destination Code'], record.Destination)
    recordNameByCode.set(record['Origin Code'], record.Origin)
  })
  countryDataNames = Object.fromEntries(map.flatMap((mapFeature) => {
    const mapName = mapFeature.properties.name
    const dataName = mapFeature.id === undefined ? undefined : recordNameByCode.get(String(mapFeature.id))
    return mapName && dataName ? [[mapName, dataName]] : []
  }))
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
      d3.select('#map-heading-eyebrow').text('CONNECTION GLOBE')
      refreshDashboard()
    }
  })
  d3.select('#proj-flat').on('click', () => {
    if (projectionMode !== 'flat') {
      projectionMode = 'flat'
      d3.select('#proj-flat').classed('active', true)
      d3.select('#proj-globe').classed('active', false)
      d3.select('#map-heading-eyebrow').text('GLOBAL CONNECTION MAP')
      refreshDashboard()
    }
  })

  // Play / Pause Animation Timer
  let playInterval: number | null = null
  const togglePlay = () => {
    const playBtn = d3.select('#play-years')
    if (playInterval !== null) {
      clearInterval(playInterval)
      playInterval = null
      playBtn.text('▶ Play').classed('playing', false)
    } else {
      playBtn.text('⏸ Pause').classed('playing', true)
      playInterval = window.setInterval(() => {
        const currentYear = Number(yearSelect.value)
        const currentIndex = years.indexOf(currentYear)
        const nextIndex = (currentIndex + 1) % years.length
        const nextYear = years[nextIndex]
        yearSelect.value = String(nextYear)
        d3.selectAll('#year-buttons button').classed('active', false)
        d3.select(`#year-buttons button[data-year="${nextYear}"]`).classed('active', true)
        render(records, map, mapNames)
      }, 1200)
    }
  }
  d3.select('#play-years').on('click', togglePlay)

  d3.selectAll('#year-buttons button').on('click', function () {
    if (playInterval !== null) {
      clearInterval(playInterval)
      playInterval = null
      d3.select('#play-years').text('▶ Play').classed('playing', false)
    }
    const button = d3.select(this)
    yearSelect.value = button.attr('data-year') ?? '2024'
    d3.selectAll('#year-buttons button').classed('active', false)
    button.classed('active', true)
    render(records, map, mapNames)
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

  updatePlaceOptions()
}).catch((error: unknown) => {
  document.querySelector<HTMLDivElement>('#app')!.innerHTML = `<main class="error"><h1>Could not load the migration data</h1><p>${error instanceof Error ? error.message : 'Unknown error'}</p><p>Make sure the app is running through Vite with <code>npm run dev</code>.</p></main>`
})
