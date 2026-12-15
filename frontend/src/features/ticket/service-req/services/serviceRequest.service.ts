import type { RequestForm } from '@/features/ticket/service-req/types/RequestForm'
import { request, toPayload } from '@/features/ticket/shared/lib/http'
import { emailAuthPayload } from '@/features/ticket/shared/lib/emailSession'

/** Public: the requester submits the Service Request Form. */
export const serviceRequestApi = {
  /** Returns the ticket number the requester uses on the Track page. */
  async submitRequest(form: RequestForm): Promise<string> {
    const res = await request<{ data: { ticketNo: string } }>('/service-requests', { method: 'POST', body: JSON.stringify({ ...toPayload(form), ...emailAuthPayload() }) })
    return res.data.ticketNo
  },
}
