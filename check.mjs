// Validates the festival list and the calendar logic. Run: node check.mjs
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { festivalWhen } = createRequire(import.meta.url)('./calendar.js');

const { festivals, count } = JSON.parse(readFileSync('data/festivals/festivals.json', 'utf8'));
assert.equal(festivals.length, count, 'count matches the list');
assert.ok(festivals.length > 1000, 'the list looks complete');
const ids = new Set();
for (const record of festivals) {
  assert.match(record.id, /^Q\d+$/, `Wikidata id: ${record.id}`);
  assert.ok(!ids.has(record.id), `duplicate ${record.id}`);
  ids.add(record.id);
  assert.ok(record.name && record.country && record.region, `name, country and region: ${record.id}`);
  assert.ok(!record.ll || record.ll.length === 2, `map point: ${record.id}`);
  assert.ok(!record.status || ['defunct', 'hiatus'].includes(record.status), `status: ${record.id}`);
  if (record.month) assert.ok(festivalWhen(record), `usual month is readable: ${record.id} ${record.month}`);
}
// The calendar never invents a date: a usual month gives an estimate labelled "usually", never "On now · until".
const today = new Date(2026, 11, 7);
assert.equal(festivalWhen({ month: 'December' }, today).status, 'month');
assert.equal(festivalWhen({ month: 'December' }, today).sure, false);
assert.equal(festivalWhen({ month: 'December–January' }, new Date(2027, 0, 10)).status, 'month');
assert.equal(festivalWhen({ month: 'July' }, new Date(2027, 2, 1)).status, 'next');
assert.equal(festivalWhen({}, today), null);
console.log(`${festivals.length} festivals, ${festivals.filter(record => record.month).length} with a usual month, ${festivals.filter(record => record.status).length} no longer held: ok`);
