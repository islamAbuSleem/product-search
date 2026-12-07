import {auth} from '@clerk/nextjs/server'
import {NextResponse} from 'next/server'
import {z} from 'zod'

import {serverClient} from '@/sanity/lib/serverClient'
import {knownProductIds} from '@/lib/search/recentCache'

const postSchema = z.object({
  query: z.string().trim().min(1).max(200).optional(),
  productId: z.string().optional(),
})

export async function GET() {
  const {userId} = await auth()
  if (!userId) {
    return NextResponse.json({error: 'Unauthorized'}, {status: 401})
  }
  const docId = `trackedSearch.${userId}`
  const doc = await serverClient.fetch(`*[_id == $id][0]`, {id: docId})
  return NextResponse.json({data: doc ?? null})
}

export async function POST(request: Request) {
  const {userId} = await auth()
  if (!userId) {
    return NextResponse.json({error: 'Unauthorized — login to save searches'}, {status: 401})
  }
  if (!process.env.SANITY_API_WRITE_TOKEN) {
    return NextResponse.json({error: 'Missing SANITY_API_WRITE_TOKEN'}, {status: 500})
  }

  const json = await request.json().catch(() => null)
  const parsed = postSchema.safeParse(json)
  if (!parsed.success) {
    return NextResponse.json({error: 'Invalid body', details: parsed.error.flatten()}, {status: 400})
  }
  const {query, productId} = parsed.data
  if (!query && !productId) {
    return NextResponse.json({error: 'Provide query or productId'}, {status: 400})
  }

  if (productId && !knownProductIds().includes(productId)) {
    return NextResponse.json({error: 'Unknown productId — run a search first'}, {status: 400})
  }

  const docId = `trackedSearch.${userId}`

  await serverClient.createIfNotExists({
    _id: docId,
    _type: 'trackedSearch',
    userId,
    savedSearches: [],
    followedProductIds: [],
  })

  const patch = serverClient.patch(docId)

  if (query) {
    patch.setIfMissing({savedSearches: []})
    patch.append('savedSearches', [{query, savedAt: new Date().toISOString(), _key: `${Date.now()}`}])
  }

  if (productId) {
    patch.setIfMissing({followedProductIds: []})
    const current = await serverClient.fetch<{followedProductIds?: string[]} | null>(`*[_id == $id][0]{followedProductIds}`, {id: docId})
    if (!current?.followedProductIds?.includes(productId)) {
      patch.append('followedProductIds', [productId])
    }
  }

  const updated = await patch.commit({autoGenerateArrayKeys: true})

  return NextResponse.json({data: updated})
}

export async function DELETE(request: Request) {
  const {userId} = await auth()
  if (!userId) {
    return NextResponse.json({error: 'Unauthorized'}, {status: 401})
  }
  if (!process.env.SANITY_API_WRITE_TOKEN) {
    return NextResponse.json({error: 'Missing SANITY_API_WRITE_TOKEN'}, {status: 500})
  }
  const json = await request.json().catch(() => null)
  const schema = z.object({productId: z.string()})
  const parsed = schema.safeParse(json)
  if (!parsed.success) {
    return NextResponse.json({error: 'Invalid body'}, {status: 400})
  }
  const {productId} = parsed.data
  const docId = `trackedSearch.${userId}`
  await serverClient.createIfNotExists({
    _id: docId,
    _type: 'trackedSearch',
    userId,
    savedSearches: [],
    followedProductIds: [],
  })
  const current = await serverClient.fetch<{followedProductIds?: string[]} | null>(`*[_id == $id][0]{followedProductIds}`, {id: docId})
  const next = (current?.followedProductIds ?? []).filter((id) => id !== productId)
  await serverClient.patch(docId).set({followedProductIds: next}).commit()
  return NextResponse.json({ok: true, followedProductIds: next})
}
