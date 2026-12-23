function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => {
    switch (ch) {
      case '&':
        return '&amp;';
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '"':
        return '&quot;';
      default:
        return '&#39;';
    }
  });
}

export function shopApprovedEmail(name: string): { subject: string; text: string; html: string } {
  const safe = escapeHtml(name.trim() || 'there');
  const subject = 'Your Areana shop is approved';
  const text = `Hello ${name.trim() || 'there'}, your shop account is approved. You can sign in and add your categories, products, and payment methods.`;
  const html = `<p>Hello ${safe},</p><p>Your shop account is approved. You can sign in and add your categories, products, and payment methods.</p>`;
  return { subject, text, html };
}

export function shopRejectedEmail(name: string, reason?: string): { subject: string; text: string; html: string } {
  const safeName = escapeHtml(name.trim() || 'there');
  const safeReason = reason?.trim() ? escapeHtml(reason.trim()) : '';
  const subject = 'Your Areana shop signup was not approved';
  const text = safeReason
    ? `Hello ${name.trim() || 'there'}, your shop signup was not approved: ${reason!.trim()}`
    : `Hello ${name.trim() || 'there'}, your shop signup was not approved.`;
  const html = `<p>Hello ${safeName},</p><p>Your shop signup was not approved.${safeReason ? ` ${safeReason}` : ''}</p>`;
  return { subject, text, html };
}

export function shopOrderEmail(shopName: string, code: string): { subject: string; text: string; html: string } {
  const safeShop = escapeHtml(shopName);
  const safeCode = escapeHtml(code);
  return {
    subject: `New order ${code}`,
    text: `You have a new order ${code} at ${shopName}. The buyer pays you directly.`,
    html: `<p>You have a new order <strong>${safeCode}</strong> at ${safeShop}. The buyer pays you directly.</p>`,
  };
}
