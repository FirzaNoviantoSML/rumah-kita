import assert from 'node:assert/strict'
import { test } from 'node:test'
import { weakPin } from '../src/children.controller'

test('PIN yang berulang atau berurutan ditolak, PIN acak diterima', () => {
  for (const pin of ['000000', '111111111111', '123456', '234567', '987654', '9876543210', '012345'])
    assert.equal(weakPin(pin), true, pin)
  for (const pin of ['482915', '739104', '591826', '121212', '100001', '13579024'])
    assert.equal(weakPin(pin), false, pin)
})
