import React, { useEffect, useState } from 'react';
import {
  Upload,
  Calculator,
  Sparkles,
  CheckCircle2,
  ArrowRight,
  Zap,
  MessageCircle,
} from 'lucide-react';
import { calculatePriceQuote, createPrintOrder, buildWhatsAppLink } from '../services/api';

async function estimatePdfPages(file) {
  if (!file || !file.name.toLowerCase().endsWith('.pdf')) return null;
  try {
    const buffer = await file.arrayBuffer();
    const text = new TextDecoder('latin1').decode(buffer);
    const matches = text.match(/\/Type\s*\/Page\b/g);
    return matches && matches.length > 0 ? matches.length : null;
  } catch {
    return null;
  }
}

export default function OrderForm({ onPreparePhone, onOrderCreated }) {
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [documentName, setDocumentName] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);

  const [paperSize, setPaperSize] = useState('A4');
  const [colorMode, setColorMode] = useState('bw');
  const [sided, setSided] = useState('single');
  const [pages, setPages] = useState(10);
  const [copies, setCopies] = useState(1);
  const [binding, setBinding] = useState('none');
  const [laminatedCover, setLaminatedCover] = useState(false);
  const [urgent, setUrgent] = useState(false);
  const [notes, setNotes] = useState('');

  const [quote, setQuote] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdOrder, setCreatedOrder] = useState(null);
  const [smsInfo, setSmsInfo] = useState(null);

  useEffect(() => {
    const validPages = Number.isInteger(Number(pages)) && Number(pages) >= 1 ? Number(pages) : 1;
    const validCopies = Number.isInteger(Number(copies)) && Number(copies) >= 1 ? Number(copies) : 1;

    let cancelled = false;
    calculatePriceQuote({
      paperSize,
      colorMode,
      sided,
      pages: validPages,
      copies: validCopies,
      binding,
      laminatedCover,
      urgent,
    })
      .then((res) => {
        if (!cancelled) setQuote(res);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [paperSize, colorMode, sided, pages, copies, binding, laminatedCover, urgent]);

  async function handleFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFile(file);
    setDocumentName(file.name);

    const detectedPages = await estimatePdfPages(file);
    if (detectedPages) {
      setPages(detectedPages);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const formData = new FormData();
      formData.append('customerName', customerName);
      formData.append('customerPhone', customerPhone);
      formData.append('documentName', documentName);
      if (selectedFile) {
        formData.append('file', selectedFile);
      }
      formData.append('paperSize', paperSize);
      formData.append('colorMode', colorMode);
      formData.append('sided', sided);
      formData.append('pages', String(pages));
      formData.append('copies', String(copies));
      formData.append('binding', binding);
      formData.append('laminatedCover', String(laminatedCover));
      formData.append('urgent', String(urgent));
      formData.append('notes', notes);

      if (onPreparePhone && customerPhone) {
        await onPreparePhone(customerPhone);
      }

      const { order, notification, smsDelivery } = await createPrintOrder(formData);
      setCreatedOrder(order);
      setSmsInfo(smsDelivery);
      onOrderCreated(order, false, notification);
    } catch (err) {
      setError(err.message || 'Could not submit order');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <div className="page-hero">
        <div>
          <h1>Place a Printout Order</h1>
          <p>
            Upload your document, check transparent live pricing in LKR, and get notified the
            moment your printouts are ready!
          </p>
        </div>
      </div>

      {createdOrder && (
        <div className="alert-success" data-testid="order-confirmation-banner">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.8rem' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 800, fontSize: '1.05rem' }}>
                <CheckCircle2 size={20} />
                Order {createdOrder.orderCode} Sent to Print Shop!
              </div>
              <p style={{ fontSize: '0.9rem', marginTop: '0.25rem' }}>
                Total: <strong>Rs. {createdOrder.totalPrice.toFixed(2)}</strong> • Live web &amp; app alerts linked to{' '}
                <strong>{createdOrder.customerPhone}</strong>.
              </p>
              <p style={{ fontSize: '0.8rem', marginTop: '0.3rem', color: '#a7f3d0' }}>
                {smsInfo?.status === 'sent'
                  ? `✓ Real SMS sent via ${smsInfo.provider.toUpperCase()} to +${smsInfo.to}`
                  : 'ℹ️ Live Browser/In-App Alert delivered! (For real SIM SMS to Dialog/Mobitel/Hutch, add Notify.lk or Text.lk API key in .env — or tap WhatsApp below)'}
              </p>
            </div>
            <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap' }}>
              <a
                href={buildWhatsAppLink(
                  createdOrder.customerPhone,
                  `PrintMate Order Confirmed!\nOrder Code: ${createdOrder.orderCode}\nDocument: ${createdOrder.documentName}\nTotal: Rs. ${createdOrder.totalPrice.toFixed(2)}`
                )}
                target="_blank"
                rel="noreferrer"
                className="btn-secondary"
                style={{ textDecoration: 'none', borderColor: 'rgba(52, 211, 153, 0.6)' }}
                data-testid="whatsapp-receipt-btn"
              >
                <MessageCircle size={15} />
                WhatsApp Receipt
              </a>
              <button
                type="button"
                className="btn-secondary"
                data-testid="goto-tracker-btn"
                onClick={() => onOrderCreated(createdOrder, true)}
              >
                Track Live Status
                <ArrowRight size={16} />
              </button>
            </div>
          </div>
        </div>
      )}

      <form className="order-grid" onSubmit={handleSubmit} noValidate>
        <div className="card">
          <div className="card-title">1. Customer & Document Details</div>

          {error && (
            <div className="alert-error" data-testid="order-form-error">
              {error}
            </div>
          )}

          <div className="form-row">
            <div>
              <label className="form-label" htmlFor="customerName">
                Your Name *
              </label>
              <input
                id="customerName"
                data-testid="input-customer-name"
                className="form-input"
                placeholder="e.g. Kasun Perera"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="form-label" htmlFor="customerPhone">
                Mobile Number (for Live Alerts) *
              </label>
              <input
                id="customerPhone"
                data-testid="input-customer-phone"
                className="form-input"
                placeholder="e.g. 0771234567"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="upload-box">
            <Upload size={24} style={{ color: '#38bdf8', marginBottom: '0.35rem' }} />
            <div style={{ fontWeight: 600, fontSize: '0.9rem', color: '#f8fafc' }}>
              Upload PDF, Word, or Image File
            </div>
            <div style={{ fontSize: '0.78rem', color: '#94a3b8', marginBottom: '0.65rem' }}>
              PDF page counts are detected automatically (Max 25 MB)
            </div>
            <input
              type="file"
              data-testid="input-file"
              accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.ppt,.pptx"
              onChange={handleFileChange}
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="documentName">
              Document Title / File Name *
            </label>
            <input
              id="documentName"
              data-testid="input-document-name"
              className="form-input"
              placeholder="e.g. Software_QA_Assignment_Final.pdf"
              value={documentName}
              onChange={(e) => setDocumentName(e.target.value)}
              required
            />
          </div>

          <div className="card-title" style={{ marginTop: '1.5rem' }}>
            2. Print Specifications
          </div>

          <div className="form-row">
            <div>
              <label className="form-label" htmlFor="paperSize">
                Paper Size
              </label>
              <select
                id="paperSize"
                data-testid="select-paper-size"
                className="form-select"
                value={paperSize}
                onChange={(e) => setPaperSize(e.target.value)}
              >
                <option value="A4">A4 Standard (210 × 297 mm)</option>
                <option value="A3">A3 Poster / Plan (297 × 420 mm)</option>
                <option value="Legal">Legal Document (216 × 356 mm)</option>
              </select>
            </div>

            <div>
              <label className="form-label" htmlFor="binding">
                Binding Option
              </label>
              <select
                id="binding"
                data-testid="select-binding"
                className="form-select"
                value={binding}
                onChange={(e) => setBinding(e.target.value)}
              >
                <option value="none">No Binding (Free)</option>
                <option value="staple">Corner Staple (+Rs. 10 / copy)</option>
                <option value="spiral">Spiral Binding (+Rs. 180 / copy)</option>
                <option value="hard">Hard Cover Thesis Binding (+Rs. 650 / copy)</option>
              </select>
            </div>
          </div>

          <div className="form-row">
            <div>
              <span className="form-label">Color Mode</span>
              <div className="choice-grid">
                <button
                  type="button"
                  data-testid="btn-color-bw"
                  className={`choice-btn ${colorMode === 'bw' ? 'selected' : ''}`}
                  onClick={() => setColorMode('bw')}
                >
                  <span>Black & White</span>
                </button>
                <button
                  type="button"
                  data-testid="btn-color-color"
                  className={`choice-btn ${colorMode === 'color' ? 'selected' : ''}`}
                  onClick={() => setColorMode('color')}
                >
                  <span>Full Color</span>
                </button>
              </div>
            </div>

            <div>
              <span className="form-label">Print Sides</span>
              <div className="choice-grid">
                <button
                  type="button"
                  data-testid="btn-sided-single"
                  className={`choice-btn ${sided === 'single' ? 'selected' : ''}`}
                  onClick={() => setSided('single')}
                >
                  <span>Single-Sided</span>
                </button>
                <button
                  type="button"
                  data-testid="btn-sided-double"
                  className={`choice-btn ${sided === 'double' ? 'selected' : ''}`}
                  onClick={() => setSided('double')}
                >
                  <span>Double-Sided</span>
                </button>
              </div>
            </div>
          </div>

          <div className="form-row">
            <div>
              <label className="form-label" htmlFor="pages">
                Pages in Document
              </label>
              <input
                id="pages"
                type="number"
                min="1"
                max="5000"
                data-testid="input-pages"
                className="form-input"
                value={pages}
                onChange={(e) => setPages(e.target.value)}
              />
            </div>
            <div>
              <label className="form-label" htmlFor="copies">
                Number of Copies
              </label>
              <input
                id="copies"
                type="number"
                min="1"
                max="1000"
                data-testid="input-copies"
                className="form-input"
                value={copies}
                onChange={(e) => setCopies(e.target.value)}
              />
            </div>
          </div>

          <div className="check-row">
            <label className="check-card">
              <span className="check-card-left">
                <input
                  type="checkbox"
                  data-testid="checkbox-laminated"
                  checked={laminatedCover}
                  onChange={(e) => setLaminatedCover(e.target.checked)}
                />
                Laminated Protective Cover
              </span>
              <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#cbd5e1' }}>
                +Rs. 120 / copy
              </span>
            </label>

            <label className="check-card">
              <span className="check-card-left">
                <input
                  type="checkbox"
                  data-testid="checkbox-urgent"
                  checked={urgent}
                  onChange={(e) => setUrgent(e.target.checked)}
                />
                <Zap size={16} style={{ color: '#f87171' }} />
                Urgent Express Queue (Priority Printing)
              </span>
              <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#f87171' }}>
                +Rs. 150
              </span>
            </label>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="notes">
              Special Instructions (Optional)
            </label>
            <textarea
              id="notes"
              rows={2}
              data-testid="input-notes"
              className="form-textarea"
              placeholder="e.g. Print cover page in color, use blue spiral ring..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </div>

        {/* Sticky Live Price Summary */}
        <aside className="card receipt-card" data-testid="price-summary-card">
          <div className="card-title">
            <Calculator size={19} style={{ color: '#38bdf8' }} />
            Live Price Breakdown
          </div>

          {quote ? (
            <div>
              <div className="receipt-line">
                <span>Rate per page ({paperSize} • {colorMode.toUpperCase()} • {sided})</span>
                <strong data-testid="price-rate">Rs. {quote.ratePerPage.toFixed(2)}</strong>
              </div>
              <div className="receipt-line">
                <span>Total print pages ({quote.totalPages} pages)</span>
                <span data-testid="price-base">Rs. {quote.basePrintCost.toFixed(2)}</span>
              </div>

              {quote.discountAmount > 0 && (
                <div className="receipt-line discount" data-testid="price-discount">
                  <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                    <Sparkles size={14} />
                    {quote.discountLabel}
                  </span>
                  <span>-Rs. {quote.discountAmount.toFixed(2)}</span>
                </div>
              )}

              {quote.bindingCost > 0 && (
                <div className="receipt-line" data-testid="price-binding">
                  <span>Binding ({copies}x)</span>
                  <span>Rs. {quote.bindingCost.toFixed(2)}</span>
                </div>
              )}

              {quote.laminatingCost > 0 && (
                <div className="receipt-line" data-testid="price-laminating">
                  <span>Laminated Cover ({copies}x)</span>
                  <span>Rs. {quote.laminatingCost.toFixed(2)}</span>
                </div>
              )}

              {quote.urgentCost > 0 && (
                <div className="receipt-line" data-testid="price-urgent">
                  <span>Urgent Express Queue</span>
                  <span>Rs. {quote.urgentCost.toFixed(2)}</span>
                </div>
              )}

              <div className="receipt-total">
                <span style={{ fontWeight: 700 }}>Estimated Total</span>
                <span className="receipt-total-amount" data-testid="price-total">
                  Rs. {quote.totalPrice.toFixed(2)}
                </span>
              </div>

              <p style={{ fontSize: '0.78rem', color: '#94a3b8', margin: '0.75rem 0 1.1rem' }}>
                Bulk discount automatically unlocks at <strong>50+ pages (10% off)</strong> and{' '}
                <strong>200+ pages (15% off)</strong>!
              </p>

              <button
                type="submit"
                className="btn-primary"
                data-testid="submit-order-btn"
                disabled={submitting}
              >
                {submitting ? 'Sending Order...' : 'Send Order to Print Shop'}
              </button>
            </div>
          ) : (
            <p style={{ color: '#64748b', fontSize: '0.9rem' }}>Calculating quote...</p>
          )}
        </aside>
      </form>
    </div>
  );
}
