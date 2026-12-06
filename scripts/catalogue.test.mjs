// What `catalogue.mjs` must do, and what it must not touch.
//
//   node --test scripts/catalogue.test.mjs
//
// The registry and GitHub are real here on purpose — a fake one would only
// prove the fake. They are also why this is not in the pages pipeline: a
// service having a bad minute should not redden a deploy. Run it by hand.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const run = promisify(execFile)
const SCRIPT = fileURLToPath(new URL('./catalogue.mjs', import.meta.url))
const CATALOGUE = new URL('../src/data/packages.ts', import.meta.url)
const VERSIONS = new URL('../src/data/versions.json', import.meta.url)
const SITES = new URL('../src/data/sites.json', import.meta.url)

const catalogue = readFileSync(CATALOGUE)
const versions = readFileSync(VERSIONS)
const sites = readFileSync(SITES)
const current = JSON.parse(versions.toString())

/** Run the script over files bent into some shape, then put them back. */
async function against({ list, known, linked } = {}) {
  if (list !== undefined) writeFileSync(CATALOGUE, list)
  if (known !== undefined) writeFileSync(VERSIONS, known)
  if (linked !== undefined) writeFileSync(SITES, linked)
  let result
  try {
    const { stdout, stderr } = await run(process.execPath, [SCRIPT])
    result = { code: 0, out: stdout + stderr }
  } catch (e) {
    result = { code: e.code ?? 1, out: (e.stdout ?? '') + (e.stderr ?? '') }
  }
  result.list = readFileSync(CATALOGUE)
  result.known = JSON.parse(readFileSync(VERSIONS, 'utf8'))
  result.linked = JSON.parse(readFileSync(SITES, 'utf8'))
  writeFileSync(CATALOGUE, catalogue)
  writeFileSync(VERSIONS, versions)
  writeFileSync(SITES, sites)
  return result
}

const withRaft = value => {
  const out = { ...current }
  if (value === null) delete out.moonraft
  else out.moonraft = value
  return JSON.stringify(out, null, 2) + '\n'
}

test('an entry already written is never edited', async () => {
  const { code, list } = await against({ known: withRaft('0.0.1') })
  assert.equal(code, 0)
  assert.deepEqual(list, catalogue)
})

test('a repository no entry names is appended, with its group from its topic', async () => {
  const gone = catalogue
    .toString()
    .replace(/ {2}\{\n {4}name: 'moonvite',\n(?:[^{}]*\n)*? {2}\},\n/, '')
  assert.notEqual(gone, catalogue.toString())
  const { code, out, list } = await against({ list: gone })
  assert.equal(code, 0)
  assert.match(out, /moonvite is in the organisation/)
  const back = list.toString()
  // it came back, in the group its topic names
  assert.match(back, /name: 'moonvite',\n\s*group: 'ui',/)
  // and nothing that was there went missing
  for (const line of gone.split('\n')) {
    if (line.trim()) assert.ok(back.includes(line), `lost: ${line}`)
  }
})

test('a module with no repository of its own is found through the registry', async () => {
  // moonmysql lives inside the moonorm repository, so GitHub never lists it.
  // Only mooncakes knows it is published. This is the case that went unseen.
  const gone = catalogue
    .toString()
    .replace(/ {2}\{\n {4}name: 'moonmysql',\n(?:[^{}]*\n)*? {2}\},\n/, '')
  assert.notEqual(gone, catalogue.toString())
  const { code, out, list } = await against({ list: gone })
  assert.equal(code, 0)
  assert.match(out, /moonmysql is in the organisation/)
  assert.match(list.toString(), /name: 'moonmysql',/)
})

test('a homepage a repository names becomes its link, and one taken off goes', async () => {
  const before = JSON.parse(sites.toString())
  const bent = { ...before, moonghost: 'https://example.invalid/' }
  delete bent.moonjson
  const { code, out, linked } = await against({ linked: JSON.stringify(bent, null, 2) + '\n' })
  assert.equal(code, 0)
  assert.match(out, /moonjson site \(none\) → https:\/\/moonbitstack\.github\.io\/moonjson\//)
  assert.match(out, /moonghost site https:\/\/example\.invalid\/ → \(none\)/)
  assert.deepEqual(linked, before)
})

test('a version that moved on is taken up', async () => {
  const { code, out, known } = await against({ known: withRaft('0.0.1') })
  assert.equal(code, 0)
  assert.match(out, /moonraft 0\.0\.1/)
  assert.equal(known.moonraft, current.moonraft)
})

test('a module that was in design and is now published gains an entry', async () => {
  const { code, out, known } = await against({ known: withRaft(null) })
  assert.equal(code, 0)
  assert.match(out, /in design/)
  assert.equal(known.moonraft, current.moonraft)
})

test('the template and the worked example are never given a version', async () => {
  const { code, out, known } = await against()
  assert.equal(code, 0)
  assert.doesNotMatch(out, /moonkit|moonhelo/)
  assert.ok(!('moonkit' in known))
  assert.ok(!('moonhelo' in known))
})

test('an entry written some other way is refused, not skipped', async () => {
  const bent = catalogue
    .toString()
    .replace(
      "  {\n    name: 'moonraft',\n    group: 'systems',",
      "  { name: 'moonraft', group: 'systems',",
    )
  const { code, out } = await against({ list: bent })
  assert.equal(code, 1)
  assert.match(out, /entries are declared/)
})

test('a catalogue in CRLF reads the same', async () => {
  const { code, out } = await against({ list: catalogue.toString().replaceAll('\n', '\r\n') })
  assert.equal(code, 0)
  assert.doesNotMatch(out, /entries are declared/)
})
