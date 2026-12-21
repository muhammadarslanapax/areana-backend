const STATUS_LABEL: Record<string, string> = {
  open: 'Open',
  in_progress: 'In progress',
  resolved: 'Resolved',
  closed: 'Closed',
};

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function statusLabel(status: string): string {
  return STATUS_LABEL[status] ?? status;
}

function layout(title: string, preview: string, body: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#F4F1EA;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeHtml(preview)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#F4F1EA;margin:0;padding:0;">
    <tr>
      <td align="center" style="padding:32px 16px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background-color:#ffffff;border-radius:18px;overflow:hidden;border:1px solid #E7E0D4;">
          <tr>
            <td style="background-color:#1A120C;padding:26px 32px 22px;">
              <p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:22px;line-height:1;letter-spacing:1px;color:#ffffff;font-weight:700;">SPORTIVO</p>
              <p style="margin:10px 0 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:13px;line-height:1.4;color:#F97316;">Book courts. Get help fast.</p>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 32px 32px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1F2937;font-size:15px;line-height:1.65;">
              ${body}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function rows(pairs: [string, string][]): string {
  return pairs
    .map(
      ([label, value]) =>
        `<tr><td style="padding:6px 0;color:#6B7280;width:110px;vertical-align:top;">${escapeHtml(label)}</td><td style="padding:6px 0;color:#111827;font-weight:600;">${escapeHtml(value)}</td></tr>`,
    )
    .join('');
}

export function contactAdminEmail(input: {
  id: string;
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  source: string;
}): { subject: string; text: string; html: string } {
  const subject = `New Sportivo ticket · ${input.subject}`;
  const text = [
    'A new contact ticket was submitted.',
    '',
    `Ticket: ${input.id}`,
    `Name: ${input.name}`,
    `Email: ${input.email}`,
    `Phone: ${input.phone}`,
    `Subject: ${input.subject}`,
    `Source: ${input.source}`,
    '',
    input.message,
    '',
    'Open the super-admin Support inbox to reply and update the status.',
  ].join('\n');
  const html = layout(
    subject,
    `${input.name} sent a new Sportivo contact ticket.`,
    `<p style="margin:0 0 16px;">A new contact ticket is waiting in the super-admin Support inbox.</p>
     <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows([
       ['Ticket', input.id],
       ['Name', input.name],
       ['Email', input.email],
       ['Phone', input.phone],
       ['Subject', input.subject],
       ['Source', input.source],
     ])}</table>
     <p style="margin:18px 0 8px;color:#6B7280;">Message</p>
     <p style="margin:0;white-space:pre-wrap;">${escapeHtml(input.message)}</p>`,
  );
  return { subject, text, html };
}

export function contactReceiptEmail(input: {
  id: string;
  name: string;
  subject: string;
}): { subject: string; text: string; html: string } {
  const subject = `We received your message · ${input.subject}`;
  const text = [
    `Hi ${input.name},`,
    '',
    'Thanks for contacting Sportivo. Your ticket is open and our team will reply by email.',
    '',
    `Ticket: ${input.id}`,
    `Subject: ${input.subject}`,
    '',
    'If you need us sooner, call or WhatsApp +92 311 1460511.',
    '',
    'Sportivo',
  ].join('\n');
  const html = layout(
    subject,
    'Your Sportivo ticket is open.',
    `<p style="margin:0 0 16px;">Hi ${escapeHtml(input.name)},</p>
     <p style="margin:0 0 16px;">Thanks for contacting Sportivo. Your ticket is open and our team will reply by email.</p>
     <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows([
       ['Ticket', input.id],
       ['Subject', input.subject],
     ])}</table>
     <p style="margin:18px 0 0;">If you need us sooner, call or WhatsApp +92 311 1460511.</p>`,
  );
  return { subject, text, html };
}

export function contactStatusEmail(input: {
  id: string;
  name: string;
  subject: string;
  status: string;
}): { subject: string; text: string; html: string } {
  const label = statusLabel(input.status);
  const subject = `Your Sportivo ticket is now ${label}`;
  const text = [
    `Hi ${input.name},`,
    '',
    `Your Sportivo ticket status changed to ${label}.`,
    '',
    `Ticket: ${input.id}`,
    `Subject: ${input.subject}`,
    `Status: ${label}`,
    '',
    'If you still need help, reply to this email or call +92 311 1460511.',
    '',
    'Sportivo',
  ].join('\n');
  const html = layout(
    subject,
    `Your ticket is now ${label}.`,
    `<p style="margin:0 0 16px;">Hi ${escapeHtml(input.name)},</p>
     <p style="margin:0 0 16px;">Your Sportivo ticket status changed to <strong>${escapeHtml(label)}</strong>.</p>
     <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows([
       ['Ticket', input.id],
       ['Subject', input.subject],
       ['Status', label],
     ])}</table>
     <p style="margin:18px 0 0;">If you still need help, reply to this email or call +92 311 1460511.</p>`,
  );
  return { subject, text, html };
}
