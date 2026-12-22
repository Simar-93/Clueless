import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { parseEnv } from 'node:util'
import { createOutfitRepository } from '../../frontend/src/data/outfitRepository.ts'

const { API_URL: url, ANON_KEY: anon, SERVICE_ROLE_KEY: service } = parseEnv(
  execFileSync('supabase', ['status', '--output', 'env'], { encoding: 'utf8' }),
)
assert.ok(url && anon && service, 'Start the local Supabase stack first')
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(new URL(url).hostname), 'This test requires local Supabase')

const provisionedIds = []

async function request(path, key, token, init) {
  const response = await fetch(url + '/' + path, {
    ...init,
    headers: {
      apikey: key, Authorization: 'Bearer ' + token,
      'Content-Type': 'application/json', ...init?.headers,
    },
  })
  if (!response.ok) throw new Error(await response.text())
  if (response.status !== 204 && response.headers.get('Content-Length') !== '0') {
    return response.json()
  }
}

async function provision() {
  const email = randomUUID() + '@example.test'
  const password = randomUUID()
  const { id } = await request('auth/v1/admin/users', service, service, {
    method: 'POST', body: JSON.stringify({ email, password, email_confirm: true }),
  })
  provisionedIds.push(id)
  const { access_token: token } = await request('auth/v1/token?grant_type=password', anon, anon, {
    method: 'POST', body: JSON.stringify({ email, password }),
  })
  return { id, token }
}

async function smoke() {
  const [owner, other] = await Promise.all([provision(), provision()])
  const repository = (token) => createOutfitRepository((path, init) => request('rest/v1/' + path, anon, token, init))
  const own = repository(owner.token)
  const outside = repository(other.token)
  const garmentId = randomUUID()
  await request('rest/v1/clothing_items', anon, owner.token, {
    method: 'POST',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({
      id: garmentId,
      category_id: '22222222-2222-4222-8222-222222222222',
      label: 'Test garment',
      original_key: owner.id + '/' + garmentId + '/original',
      processing_status: 'failed',
      archived_at: new Date().toISOString(),
    }),
  })
  const outfitId = randomUUID()
  const placement = { id: randomUUID(), clothingItemId: garmentId, positionX: 100, positionY: 300, scale: 0.5, rotation: 30, zIndex: 0 }
  const first = { outfitId, expectedRevision: 0, document: { name: 'Test outfit', canvas: { width: 960, height: 720 }, items: [placement] } }
  const updated = { ...first, expectedRevision: 1, document: { ...first.document, name: 'Updated outfit' } }

  const stale = { ok: false, reason: 'stale_revision' }
  for (const input of [first, updated]) {
    const outcomes = await Promise.all([own.saveOutfit(input), own.saveOutfit(input)])
    assert.deepEqual(outcomes.find((result) => !result.ok), stale)
    assert.deepEqual(outcomes.find((result) => result.ok), { ok: true, outfitId, revision: input.expectedRevision + 1 })
  }
  const loaded = await own.getOutfit(outfitId)
  assert.equal(loaded.revision, 2)
  assert.deepEqual(loaded.document, updated.document)
  assert.equal(loaded.garments[0].id, garmentId)
  assert.ok(loaded.garments[0].archivedAt)
  assert.equal((await own.listOutfits())[0].id, outfitId)
  assert.equal(await outside.getOutfit(outfitId), null)
  assert.deepEqual(await outside.saveOutfit({ ...updated, expectedRevision: 2 }), stale)
  await outside.deleteOutfit(outfitId)
  assert.ok(await own.getOutfit(outfitId))
  await own.deleteOutfit(outfitId)
  assert.equal(await own.getOutfit(outfitId), null)
  const survivingGarments = await request('rest/v1/clothing_items?id=eq.' + garmentId, anon, owner.token)
  assert.equal(survivingGarments.length, 1)
  console.log('PostgREST smoke passed: concurrent create/update, nested load/list, cross-account isolation, delete, archived garment retention')
}

try {
  await smoke()
} finally {
  await Promise.all(provisionedIds.map((id) => request('auth/v1/admin/users/' + id, service, service, { method: 'DELETE' })))
}
