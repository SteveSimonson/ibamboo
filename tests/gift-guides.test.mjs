import assert from 'node:assert/strict'
import test from 'node:test'

import {
  blackFridayBoost,
  featuredGiftGuides,
  getGiftGuide,
} from '../src/data/giftGuides.ts'

const dec6 = new Date(2026, 11, 6, 12)
const nov20 = new Date(2026, 10, 20, 12)

test('featured gift guides omit black-friday on 2026-12-06 when the weekend boost is 0', () => {
  assert.equal(blackFridayBoost(dec6), 0)
  const slugs = featuredGiftGuides(5, dec6).map((guide) => guide.slug)
  assert.equal(slugs.includes('black-friday'), false)
  assert.ok(slugs.length > 0)
  assert.equal(getGiftGuide('black-friday')?.slug, 'black-friday')
})

test('featured gift guides may lead with black-friday on 2026-11-20', () => {
  assert.ok(blackFridayBoost(nov20) > 0)
  assert.equal(featuredGiftGuides(5, nov20)[0]?.slug, 'black-friday')
})
