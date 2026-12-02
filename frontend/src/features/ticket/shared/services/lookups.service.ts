import { request } from '@/features/ticket/shared/lib/http'

interface Named { id: string; name: string }

export const lookupsApi = {
  async listOffices(): Promise<string[]> {
    const res = await request<{ data: Named[] }>('/offices')
    return res.data.map((o) => o.name)
  },
  async listCategories(): Promise<string[]> {
    const res = await request<{ data: Named[] }>('/categories')
    return res.data.map((c) => c.name)
  },
}
