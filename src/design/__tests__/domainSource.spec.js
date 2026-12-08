import { beforeEach, describe, expect, it, vi } from 'vitest'
import http from '@/httpclient'
import { createDomainSource, isDomainBatch } from '../domainSource'

vi.mock('@/httpclient', () => ({ default: { get: vi.fn() } }))

describe('backend import capabilities', () => {
  beforeEach(() => vi.resetAllMocks())

  it.each([404, 405])(
    'disables batch history for an older backend returning %i',
    async (status) => {
      http.get.mockRejectedValue({ response: { status } })
      const source = createDomainSource()
      expect(await source.batches()).toEqual([])
      expect(await source.batches(42)).toEqual([])
      expect(await source.ensureBatchSupport()).toBe(false)
      expect(http.get).toHaveBeenCalledTimes(1)
    },
  )

  it.each([401, 403, 500])(
    'preserves real authentication and server errors (%i)',
    async (status) => {
      const error = { response: { status } }
      http.get.mockRejectedValue(error)
      const source = createDomainSource()
      await expect(source.ensureBatchSupport()).rejects.toBe(error)
      expect(source.supportsBatchImports.value).toBe(null)
    },
  )

  it('retains batch support and deduplicates capability probes', async () => {
    http.get.mockResolvedValue({ data: [] })
    const source = createDomainSource()
    expect(await Promise.all([source.ensureBatchSupport(), source.ensureBatchSupport()])).toEqual([
      true,
      true,
    ])
    expect(http.get).toHaveBeenCalledTimes(1)
    const batch = { id: 'batch-uuid', status: 'pending', stage: 'validation' }
    http.get.mockResolvedValue({ data: [batch] })
    expect(await source.batches(42)).toEqual([batch])
  })

  it('distinguishes staged imports from older operation responses', () => {
    expect(isDomainBatch({ id: 'batch-uuid', status: 'pending' })).toBe(true)
    for (const result of [
      null,
      { success: true, state: 'success' },
      { id: 42 },
      { status: 'pending' },
    ])
      expect(isDomainBatch(result)).toBe(false)
  })
})
