/**
 * The countries that the pages offer: the US one in the library, and every file that the site build found in
 * collections/. Nothing here or in the pages names a country, so a new file appears by itself.
 */
import { US, addCollections, expandCollection, getDefaultRegistry } from './rackspec.js';

const FOLDER = 'collections/';

/** Every country, and a message for each file that could not be used */
export async function loadCountries(fetchJson = getJson) {
  const problems = [];
  let files = [];
  try {
    files = await fetchJson(`${FOLDER}index.json`);
  } catch {
    problems.push('The list of countries could not be loaded, so only US ribbons are available.');
  }
  const loaded = await Promise.all(files.map(async file => {
    try {
      const collection = await fetchJson(FOLDER + file);
      // A mistake would stop every rack from being drawn
      addCollections(getDefaultRegistry(), [collection]);
      return collection;
    } catch {
      problems.push(`The country file ${file} could not be used.`);
      return null;
    }
  }));
  return countriesFrom(loaded.filter(Boolean), problems);
}

async function getJson(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response.json();
}

export function countriesFrom(collections, problems = []) {
  const all = [US, ...collections].map(expandCollection);
  const { entries } = addCollections(getDefaultRegistry(), collections);
  const ribbonsOf = new Map(all.map(({ id }) => [id, []]));
  for (const ribbon of entries.values()) ribbonsOf.get(ribbon.collection)?.push(ribbon);

  return {
    /** To pass to the library */
    collections,
    problems,
    all,
    /** Every ribbon by its code */
    ribbons: entries,
    ribbonsOf: country => ribbonsOf.get(country.id),
    branchesOf: country => Object.entries(country.branches ?? {}).map(([code, branch]) => ({ code, ...branch })),
    /** The country of a value of `br`, or undefined if it is not here */
    countryOf: br => all.find(({ branches }) => branches && Object.hasOwn(branches, br)),
  };
}

/** What to say about a rack whose `br` is not here, or null if it is */
export function missingBranch(countries, br) {
  if (countries.countryOf(br)) return null;
  const id = br.split('-')[0];
  const country = countries.all.find(c => c.id === id);
  return country
    ? `${country.name} has no branch “${br}” here, so this rack is drawn with US sizes and without an order of precedence.`
    : `This site has no country file for “${br}”. The rack is drawn with US sizes, and awards it does not know are gray.`;
}

/** A country's ribbons in groups: those that every branch wears, and then by who wears them */
export function groupRibbons(countries, country, ribbons = countries.ribbonsOf(country)) {
  const branches = countries.branchesOf(country);
  const groups = new Map();
  for (const ribbon of ribbons) {
    const worn = branches.filter(({ code }) => ribbon.branch.includes(code));
    const label = branches.length > 1 && worn.length === branches.length ? 'All branches' : worn.map(b => b.name).join(', ');
    if (!groups.has(label)) groups.set(label, []);
    groups.get(label).push(ribbon);
  }
  return [...groups].map(([label, list]) => ({ label, ribbons: list }));
}

/** For searching: small letters without accents, so that "zaslugi" finds "Zasługi" */
export function plain(text) {
  return text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[łđøħıßæœðþ]/g, letter => PLAIN[letter]);
}

/** Letters that are not made of a plain one and an accent */
const PLAIN = { ł: 'l', đ: 'd', ø: 'o', ħ: 'h', ı: 'i', ß: 'ss', æ: 'ae', œ: 'oe', ð: 'd', þ: 'th' };

const MATERIAL_NAMES = { b: 'Bronze', s: 'Silver', g: 'Gold', w: 'White' };

/** Controls for the devices that a country adds, like DEVICE_CONTROLS in designer-model.js */
export function deviceControls(country) {
  return Object.entries(country.devices ?? {}).flatMap(([type, { name, materials = [], count }]) => {
    const kind = count ? 'count' : 'check';
    if (materials.length === 0) return [{ type, label: name, kind }];
    return materials.map((material, i) => ({
      type, material, isDefault: i === 0, kind,
      label: materials.length > 1 ? `${name}, ${MATERIAL_NAMES[material].toLowerCase()}` : name,
    }));
  });
}
