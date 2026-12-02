import type { RequestForm } from '@/features/ticket/service-req/types/RequestForm'
import { PreviewShell } from '@/features/ticket/shared/components/PreviewShell'
import { PrintSheet } from '@/features/ticket/service-req/components/PrintSheet'

/** Full-screen print preview of the form. "Print" opens the browser print dialog (or Save as PDF). */
export function PrintPreview({ form, onClose }: { form: RequestForm; onClose: () => void }) {
  return (
    <PreviewShell printLabel="Print / save as PDF" onClose={onClose}>
      <PrintSheet d={form} />
    </PreviewShell>
  )
}
