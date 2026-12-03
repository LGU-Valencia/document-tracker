import { PreviewShell } from '@/features/ticket/shared/components/PreviewShell'
import { BorrowRequestLetterPrintSheet } from '@/features/ticket/borrow-slip/components/BorrowRequestLetterPrintSheet'
import type { BorrowRequestLetterData } from '@/features/ticket/borrow-slip/components/BorrowRequestLetterPrintSheet'

/** Full-screen print preview of the Request Letter. */
export function BorrowRequestLetterPreview({
  letter,
  dateLabel,
  refNo,
  onClose,
}: {
  letter: BorrowRequestLetterData
  dateLabel: string
  refNo?: string
  onClose: () => void
}) {
  return (
    <PreviewShell title="Request Letter — Print Preview" printLabel="Print / save as PDF" onClose={onClose}>
      <BorrowRequestLetterPrintSheet d={letter} dateLabel={dateLabel} refNo={refNo} />
    </PreviewShell>
  )
}
