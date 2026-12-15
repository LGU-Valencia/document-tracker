import type { BorrowSlip } from '@/features/ticket/borrow-slip/types/BorrowSlip'
import { request, toPayload } from '@/features/ticket/shared/lib/http'
import { emailAuthPayload } from '@/features/ticket/shared/lib/emailSession'

/** Public: the client's request letter (step 1) and the filled-out Borrow Slip (step 2). */
export const borrowSlipApi = {
  async submitBorrowSlip(slip: BorrowSlip): Promise<void> {
    await request('/borrow-slips', { method: 'POST', body: JSON.stringify(toPayload(slip)) })
  },
  /** Request letter (step 1 of the Borrow Slip process). Returns the reference number. */
  async submitBorrowRequest(letter: Record<string, string>): Promise<string> {
    const res = await request<{ data: { refNo: string } }>('/borrow-requests', { method: 'POST', body: JSON.stringify({ ...toPayload(letter), ...emailAuthPayload() }) })
    return res.data.refNo
  },
}
