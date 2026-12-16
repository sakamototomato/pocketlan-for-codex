import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { createPasswordVerifier } from '../lib/password.mjs'

const first = randomBytes(20).toString('hex')
const second = first + '新'
const { verifyPassword: verifyFirst } = await createPasswordVerifier(first)
const { verifyPassword: verifySecond } = await createPasswordVerifier(second)
assert.ok(await verifyFirst(first))
assert.ok(await verifySecond(second))
assert.equal(await verifySecond(first), false)
assert.equal(await verifyFirst(second), false)
assert.equal(await verifySecond(''), false)
await assert.rejects(createPasswordVerifier(''), /empty/)
for (const [password, different] of [['7', '7\0'], ['007', '7'], [' ', ''], [' 7 ', '7'], ['密"'.repeat(600), '密']]) {
  const { verifyPassword, loginBodyLimit } = await createPasswordVerifier(password)
  assert.ok(await verifyPassword(password))
  assert.equal(await verifyPassword(different), false)
  assert.ok(Buffer.byteLength(JSON.stringify({ password })) <= loginBodyLimit)
}
console.log('PASS passwords match exactly, including single digits, spaces, leading zeros and long inputs.')
