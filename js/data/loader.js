// Loads every data tab (M2j §4.1) from data/<tab>.csv and converts its cells by the schema.
// Conventions (§3.1): row 1 is the header; the `notes` column, columns starting with '_', blank
// rows and rows whose first cell starts with '#' are ignored; an empty cell is left out of the row
// object (the code's default applies). Each row keeps `_row`, its row number in the sheet.
// Problems are collected as { tab, row, column, message }; nothing here throws on bad data.

import { parseCsv } from './csv.js';
import { TABS, GLOBAL_TYPES, DRUID_KEYS } from './schema.js';

const ID_RE = /^[a-zA-Z][a-zA-Z0-9]*$/;

// Converts one cell; returns { value } or { error }.
function convert(type, raw) {
  const s = raw.trim();
  switch (type) {
    case 'text': return { value: s };
    case 'colour': return /^#[0-9a-fA-F]{6}$/.test(s) ? { value: s } : { error: `"${s}" is not a colour (#rrggbb, e.g. #8fbcaa)` };
    case 'id': return ID_RE.test(s) ? { value: s } : { error: `"${s}" is not an ID (letters and digits only, e.g. hawkfeatherCrown)` };
    case 'number': case 'int': {
      const n = Number(s);
      if (!Number.isFinite(n)) return { error: `"${s}" is not a number` };
      if (type === 'int' && !Number.isInteger(n)) return { error: `"${s}" is not a whole number` };
      return { value: n };
    }
    case 'bool': {
      const u = s.toUpperCase();
      return u === 'TRUE' ? { value: true } : u === 'FALSE' ? { value: false } : { error: `"${s}" is not TRUE or FALSE` };
    }
    case 'list': {
      const parts = s.split(/[,;]/).map((p) => p.trim()).filter((p) => p !== '');
      const nums = parts.map(Number);
      return nums.every(Number.isFinite) ? { value: nums } : { error: `"${s}" is not a list of numbers (e.g. "1.5, 4")` };
    }
    default: return { value: s };
  }
}

// Column spec for a header in a tab, or null if unknown. A tab's pattern is one [regex, spec] pair
// or a list of them.
function columnSpec(tabs, tab, name) {
  const def = tabs[tab];
  if (def.columns[name]) return def.columns[name];
  const patterns = !def.pattern ? [] : Array.isArray(def.pattern[0]) ? def.pattern : [def.pattern];
  const match = patterns.find(([regex]) => regex.test(name));
  if (match) {
    const spec = match[1];
    if (spec.type === 'effect') return { type: name.endsWith('_value') ? 'number' : name.endsWith('_op') ? 'id' : 'text' };
    return spec;
  }
  return null;
}

// Parses one tab's CSV text into typed rows.
export function readTab(tab, text, problems, tabs = TABS) {
  const records = parseCsv(text);
  const rows = [];
  if (records.length === 0) {
    problems.errors.push({ tab, row: 1, column: '', message: 'the tab is empty (no header row)' });
    return rows;
  }
  const header = records[0].map((h) => h.trim());
  const columns = header.map((name) => {
    if (name === '' || name === 'notes' || name.startsWith('_')) return null;
    const spec = columnSpec(tabs, tab, name);
    if (!spec) {
      problems.warnings.push({ tab, row: 1, column: name, message: 'unknown column (ignored)' });
      return null;
    }
    return { name, spec };
  });
  for (const [name, spec] of Object.entries(tabs[tab].columns)) {
    if (spec.required && !header.includes(name)) problems.errors.push({ tab, row: 1, column: name, message: 'required column is missing' });
  }
  records.slice(1).forEach((record, i) => {
    const rowNumber = i + 2;
    if (record.every((c) => c.trim() === '')) return;    // blank row
    if (record[0].trim().startsWith('#')) return;         // commented out
    if (tabs[tab].scratchWithoutId && (record[header.indexOf('id')] ?? '').trim() === '') return; // a draft row (the tips tab)
    const row = { _row: rowNumber };
    columns.forEach((col, c) => {
      if (!col) return;
      const raw = record[c] ?? '';
      if (raw.trim() === '') {
        if (col.spec.required) problems.errors.push({ tab, row: rowNumber, column: col.name, message: 'a value is required' });
        return;
      }
      if (col.spec.type === 'value') { row[col.name] = raw.trim(); return; } // typed by its key below
      const r = convert(col.spec.type, raw);
      if (r.error) problems.errors.push({ tab, row: rowNumber, column: col.name, message: r.error });
      else row[col.name] = r.value;
    });
    rows.push(row);
  });
  // globals / druid: each value converted by its key's type.
  const keyTypes = tab === 'globals' ? GLOBAL_TYPES : tab === 'druid' ? DRUID_KEYS : null;
  if (keyTypes) {
    for (const row of rows) {
      const type = keyTypes[row.key];
      if (!type) {
        if (row.key !== undefined) problems.warnings.push({ tab, row: row._row, column: 'key', message: `unknown setting "${row.key}" (ignored)` });
        continue;
      }
      if (row.value === undefined) {
        if (type === 'sprite' || type === 'optionalString') continue; // a sprite (or an optional text) may be left blank
        problems.errors.push({ tab, row: row._row, column: 'value', message: `${row.key} needs a value` });
        continue;
      }
      const r = convert(type, row.value);
      if (r.error) problems.errors.push({ tab, row: row._row, column: 'value', message: `${row.key}: ${r.error}` });
      else row.value = r.value;
    }
  }
  return rows;
}

// Fetches and reads every tab. urlFor(tab) gives each tab's URL. Returns { tables, problems }.
// urlFor(tab) gives each tab's address; failHint is added to a tab's "could not load" error.
// tabs: the tab definitions (schema.js TABS, or NARRATIVE_TABS for the Narrative sheet, M5a §1).
export async function loadTables(urlFor, failHint = '', tabs = TABS) {
  const problems = { errors: [], warnings: [] };
  const tables = {};
  await Promise.all(Object.keys(tabs).map(async (tab) => {
    let text;
    try {
      const res = await fetch(urlFor(tab), { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      text = await res.text();
      // An unpublished Google Sheet answers with a sign-in page rather than an HTTP error.
      if (text.trimStart().startsWith('<')) throw new Error('got a web page, not CSV');
    } catch (err) {
      problems.errors.push({ tab, row: '', column: '', message: `could not load ${urlFor(tab)} (${err.message})${failHint}` });
      tables[tab] = [];
      return;
    }
    tables[tab] = readTab(tab, text, problems, tabs);
  }));
  return { tables, problems };
}
