import { test } from 'node:test'
import assert from 'node:assert/strict'
import { wheelPages, sector } from '../public/emote-wheel.js'
import { emoteList } from '../public/emotes.js'

test('Eight clock directions and a neutral center', () => {
  assert.equal(sector(1, 1, 14), -1)
  for (let i = 0; i < 8; i++)
    assert.equal(sector(70 * Math.sin((i * Math.PI) / 4), -70 * Math.cos((i * Math.PI) / 4), 14), i)
})

test('Every slot is reachable with no favorites or an overflowing favorites list', () => {
  const ids = emoteList.map((d) => d.id)
  for (const n of [0, 1, 8, 9, 16, 75, 134]) {
    const favorites = ids.slice(0, n).reverse()
    const pages = wheelPages(ids[3], favorites)
    assert.deepEqual(
      pages.filter((p) => p.name === 'All emotes').flatMap((p) => p.ids),
      ids,
    )
    const quick = pages.filter((p) => p.name !== 'All emotes').flatMap((p) => p.ids)
    assert.deepEqual(quick.slice(0, n), favorites)
    assert.equal(new Set(quick).size, quick.length)
    assert.equal(pages[0].ids.length, 8)
    for (const page of pages) assert(page.ids.length > 0 && page.ids.length <= 8)
  }
})

test('explicit wheel pins win over favorites and the tap key without hiding overflow', () => {
  const ids = emoteList.map((d) => d.id)
  const favorites = ids.slice(0, 17)
  const pins = [ids[30], null, ids[2], null, null, null, null, ids[0]]
  for (const selected of [ids[0], ids[33]]) {
    const [first, ...pages] = wheelPages(selected, favorites, pins)
    assert.deepEqual(first.ids, [ids[30], ids[1], ids[2], ...ids.slice(3, 7), ids[0]])
    const overflow = pages.filter((p) => p.name === 'Favorites').flatMap((p) => p.ids)
    assert.deepEqual(overflow, ids.slice(7, 17))
    assert.deepEqual(
      pages.filter((p) => p.name === 'All emotes').flatMap((p) => p.ids),
      ids,
    )
  }
})
