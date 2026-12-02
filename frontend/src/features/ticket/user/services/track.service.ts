import type { TrackResult } from '@/features/ticket/shared/types/Tickets'
import { request } from '@/features/ticket/shared/lib/http'

/** Public: the requester follows a request with the reference number (SR-... or BR-...). */
export const trackApi = {
  async track(ref: string): Promise<TrackResult> {
    const res = await request<{ data: TrackResult }>(`/track/${encodeURIComponent(ref.trim())}`)
    return res.data
  },
  async confirmReceived(ref: string, name: string): Promise<TrackResult> {
    const res = await request<{ data: TrackResult }>(`/track/${encodeURIComponent(ref)}/received`, { method: 'POST', body: JSON.stringify({ name }) })
    return res.data
  },
  async signReceiving(ref: string, name: string): Promise<TrackResult> {
    const res = await request<{ data: TrackResult }>(`/track/${encodeURIComponent(ref)}/sign-receiving`, { method: 'POST', body: JSON.stringify({ name }) })
    return res.data
  },
}
