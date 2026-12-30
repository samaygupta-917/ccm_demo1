// Invoice terms block and mark-as-paid.

const baseInvoiceDetail = V['invoice-detail'];
V['invoice-detail'] = () => {
  const i = S.invoices.find((x) => x.id === S.currentInvoice);
  const html = baseInvoiceDetail();
  if (!i) return html;
  if (i.status === 'Paid')
    return html.replace(
      /<button class="btn btn-p" onclick="sendInvoice\('[^']*'\)">Submit to client<\/button>/,
      '<span class="chip ok">Paid</span>'
    );
  return html.replace(
    '<span class="chip ok">Submitted to client</span>',
    `<span class="chip ok">Submitted to client</span><button class="btn btn-p" onclick="markInvoicePaid('${i.id}')">Mark as paid</button>`
  );
};
function markInvoicePaid(id) {
  const inv = S.invoices.find((x) => x.id === id);
  if (!inv || inv.status !== 'Submitted to client')
    return toast('Submit the invoice to the client first');
  inv.status = 'Paid';
  inv.paidAt = Date.now();
  const q = S.quotes.find((x) => x.no === inv.quoteNo);
  if (q) q.status = 'Paid';
  logOpp(inv.opp, 'sync', `Invoice ${inv.invoiceNo} marked as paid`);
  save();
  toast('Invoice marked as paid');
  render();
}
