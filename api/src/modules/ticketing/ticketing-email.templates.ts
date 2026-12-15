/* eslint-disable @typescript-eslint/no-explicit-any */
export interface TicketEmail { to: string; subject: string; text: string; html: string }

const esc = (v: unknown) =>
  String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const when = (v: unknown): string => {
  if (!v) return '';
  const d = new Date(v as string);
  return Number.isNaN(d.getTime())
    ? String(v)
    : d.toLocaleString('en-PH', { timeZone: 'Asia/Manila', dateStyle: 'medium', timeStyle: 'short' });
};

const EQUIPMENT_LABELS: Record<string, string> = {
  systemUnit: 'System unit', monitor: 'Monitor', laptop: 'Laptop', allInOne: 'All-in-one', printer: 'Printer',
  projector: 'Projector', accessories: 'Accessories', other: 'Other',
};

type Row = [string, unknown];

function render(opts: { to: string; subject: string; heading: string; intro: string; refNo: string; rows: Row[]; trackUrl: string; footer: string }): TicketEmail {
  const rows = opts.rows.filter(([, v]) => v !== null && v !== undefined && String(v).trim() !== '');
  const text = [
    opts.heading, '', opts.intro, '', `Reference number: ${opts.refNo}`, '',
    ...rows.map(([k, v]) => `${k}: ${v}`), '', `Track this request: ${opts.trackUrl}`, '', opts.footer,
  ].join('\n');
  const html =
    '<div style="font-family:Arial,Helvetica,sans-serif;color:#0f172a;max-width:600px;margin:0 auto;">' +
    `<h2 style="color:#1d4ed8;margin:0 0 8px;">${esc(opts.heading)}</h2>` +
    `<p style="margin:0 0 16px;">${esc(opts.intro)}</p>` +
    '<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:16px;text-align:center;margin:0 0 16px;">' +
    '<div style="font-size:12px;color:#64748b;">Reference number</div>' +
    `<div style="font-size:24px;font-weight:700;letter-spacing:1px;">${esc(opts.refNo)}</div></div>` +
    '<table style="width:100%;border-collapse:collapse;font-size:14px;">' +
    rows.map(([k, v]) =>
      `<tr><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;color:#64748b;width:38%;vertical-align:top;">${esc(k)}</td>` +
      `<td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;">${esc(v).replace(/\n/g, '<br>')}</td></tr>`).join('') +
    '</table>' +
    `<p style="margin:20px 0;"><a href="${esc(opts.trackUrl)}" style="background:#1d4ed8;color:#fff;text-decoration:none;padding:10px 18px;border-radius:6px;display:inline-block;">Track this request</a></p>` +
    `<p style="color:#64748b;font-size:12px;">${esc(opts.footer)}</p></div>`;
  return { to: opts.to, subject: opts.subject, text, html };
}

const FOOTER = 'City Government of Valencia · ICT/ITSD. This is an automatic message. Please do not reply.';

export function serviceRequestEmail(to: string, r: any, trackUrl: string): TicketEmail {
  return render({
    to, subject: `Service request received: ${r.ticketNo}`,
    heading: 'Your service request has been received',
    intro: 'ICT/ITSD received your service request. Save the reference number below to track it.',
    refNo: r.ticketNo, trackUrl, footer: FOOTER,
    rows: [
      ['Status', 'Pending'], ['Submitted', when(r.createdAt)], ['Office', r.office], ['Requester', r.name],
      ['Contact number', r.contactNumber], ['Email', to], ['Date', r.date], ['Tag number', r.tagNumber],
      ['Category', r.category], ['Equipment', r.equipment], ['Service type', r.serviceType],
      ['With power cord', r.withPowerCord], ['Request details', r.requestDetails],
    ],
  });
}

export function borrowRequestEmail(to: string, r: any, trackUrl: string): TicketEmail {
  return render({
    to, subject: `Borrow request received: ${r.refNo}`,
    heading: 'Your borrow request has been received',
    intro: 'ICT/ITSD received your request letter. Once it is accepted, fill in the Borrow Slip using this reference number.',
    refNo: r.refNo, trackUrl, footer: FOOTER,
    rows: [
      ['Status', 'Pending'], ['Submitted', when(r.createdAt)], ['Office', r.office], ['Requester', r.name],
      ['Contact number', r.contactNumber], ['Email', to], ['Equipment requested', r.equipmentRequested],
      ['Activity', r.activity], ['Date of activity', r.activityDate], ['Expected return date', r.returnDate],
      ['Purpose', r.purpose],
    ],
  });
}

export function borrowSlipEmail(to: string, r: any, trackUrl: string): TicketEmail {
  const s = r.slip ?? {};
  return render({
    to, subject: `Borrow slip received: ${r.refNo}`,
    heading: 'Your borrow slip has been received',
    intro: 'ICT/ITSD received your borrow slip. The item will be released once it is reviewed. Save the reference number below to track it.',
    refNo: r.refNo, trackUrl, footer: FOOTER,
    rows: [
      ['Status', 'Borrow slip submitted'], ['Office', r.office], ['Borrower', r.name], ['Contact number', r.contactNumber],
      ['Email', to], ['Equipment requested', r.equipmentRequested], ['Activity', r.activity],
      ['Date of activity', r.activityDate], ['Expected return date', r.returnDate], ['Purpose', r.purpose],
      ['Equipment type', (s.equipmentTypes ?? []).map((k: string) => EQUIPMENT_LABELS[k] ?? k).join(', ')],
      ['Other (specify)', s.otherSpecify], ['Tag number', s.tagNumber], ['Serial number', s.serialNumber],
      ['Brand', s.brand], ['Model', s.model], ['PAR number', s.parNumber], ['PAR assigned to', s.parAssignedTo],
      ['Amount', s.amount], ['Borrowed by', s.borrowedBy],
    ],
  });
}
