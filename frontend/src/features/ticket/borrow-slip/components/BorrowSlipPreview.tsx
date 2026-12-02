import type { BorrowSlip } from '@/features/ticket/borrow-slip/types/BorrowSlip'
import { BorrowSlipPrintSheet } from '@/features/ticket/borrow-slip/components/BorrowSlipPrintSheet'
import { PreviewShell } from '@/features/ticket/shared/components/PreviewShell'

/** Full-screen print preview of the Borrow Slip. "Save/Print PDF" opens the browser print dialog. */
export function BorrowSlipPreview({ slip, onClose }: { slip: BorrowSlip; onClose: () => void }) {
  return (
    <PreviewShell printLabel="Save/Print PDF" onClose={onClose}>
      <BorrowSlipPrintSheet d={slip} />
    </PreviewShell>
  )
}
