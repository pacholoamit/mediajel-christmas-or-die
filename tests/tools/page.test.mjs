// What chats and search engines read in the head of the page.
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { basename } from 'node:path'
import { test } from 'node:test'

/** Slack reads no further than this, and the whole page is several megabytes. */
const READ_BY_CHATS = 32768
const inProject = (path) => new URL(`../../${path}`, import.meta.url)
const start = readFileSync(inProject('index.html')).subarray(0, READ_BY_CHATS).toString()
const tag = (name) => start.match(new RegExp(`<meta (?:name|property)="${name}" content="([^"]+)">`))?.[1]
const home = start.match(/<link rel="canonical" href="([^"]+)">/)?.[1]

/** Width and height of a JPEG, from the header of its picture. */
function sizeOf(jpeg) {
  let at = 2
  while (jpeg[at + 1] < 0xc0 || jpeg[at + 1] > 0xc2) at += 2 + jpeg.readUInt16BE(at + 2)
  return { width: jpeg.readUInt16BE(at + 7), height: jpeg.readUInt16BE(at + 5) }
}

test('a link shows title, words and a large picture', () => {
  for (const name of ['og:title', 'og:description', 'og:image', 'og:image:alt', 'twitter:image']) assert.ok(tag(name), name)
  assert.equal(tag('twitter:card'), 'summary_large_image')
  assert.equal(tag('og:url'), home)
})

test('the picture lies beside the page and is as large as the tags say', () => {
  assert.equal(new URL(tag('og:image')).origin, new URL(home).origin)
  const file = inProject(`site/${basename(tag('og:image'))}`)
  assert.ok(existsSync(file))
  assert.deepEqual(sizeOf(readFileSync(file)), { width: +tag('og:image:width'), height: +tag('og:image:height') })
})

test('search engines get a description that fits, and what kind of thing this is', () => {
  assert.ok(tag('description').length <= 160, `${tag('description').length} characters`)
  const facts = JSON.parse(start.match(/<script type="application\/ld\+json">(.+?)<\/script>/)[1])
  assert.equal(facts['@type'], 'VideoGame')
  assert.equal(facts.url, home)
  assert.equal(tag('robots'), undefined)
})
