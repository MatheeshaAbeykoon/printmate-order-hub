import React, { useEffect, useState } from 'react';
import { Search, CheckCircle2, Clock, Printer } from 'lucide-react';
import { fetchOrders } from '../services/api';

const STEP_ORDER = ['pending', 'accepted', 'printing', 'ready'];

function getStepIndex(status) {
  if (status === 'completed') return 4;
  return STEP_ORDER.indexOf(status);
}

export default function CustomerTracker({ activePhone, onPhoneChange, refreshTrigger }) {
  const [phoneInput, setPhoneInput] = useState(activePhone || '');
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);

  async function loadCustomerOrders(targetPhone) {
    const clean = String(targetPhone || '').trim();
    if (!clean) return;
    setLoading(true);
    try {
      const isOrderCode = /^PM-\d+$/i.test(clean);
      const list = await fetchOrders(
        isOrderCode ? { orderCode: clean } : { phone: clean }
      );
      setOrders(list);
      if (!isOrderCode) {
        onPhoneChange(clean);
      } else if (list[0]?.customerPhone) {
        onPhoneChange(list[0].customerPhone);
      }
    } catch {
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (activePhone) {
      setPhoneInput(activePhone);
      loadCustomerOrders(activePhone);
    }
  }, [activePhone, refreshTrigger]);

  function handleSearch(e) {
    e.preventDefault();
    loadCustomerOrders(phoneInput);
  }

  const readyOrders = orders.filter((o) => o.status === 'ready');

  return (
    <div>
      <div className="page-hero">
        <div>
          <h1>Track Your Printout Status</h1>
          <p>
            Enter your mobile number or order code (e.g. PM-1001) to monitor real-time printing
            progress.
          </p>
        </div>
      </div>

      <form
        className="card"
        onSubmit={handleSearch}
        style={{ display: 'flex', gap: '0.75rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}
      >
        <input
          className="form-input"
          style={{ flex: 1, minWidth: '230px' }}
          data-testid="tracker-phone-input"
          placeholder="Enter Mobile Number (e.g. 0771234567) or Order Code (PM-1001)"
          value={phoneInput}
          onChange={(e) => setPhoneInput(e.target.value)}
        />
        <button
          type="submit"
          className="btn-primary"
          style={{ width: 'auto', padding: '0.7rem 1.4rem' }}
          data-testid="tracker-search-btn"
        >
          <Search size={17} />
          Track Orders
        </button>
      </form>

      {readyOrders.length > 0 && (
        <div className="alert-success" data-testid="ready-pickup-banner">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', fontWeight: 800, fontSize: '1.08rem' }}>
            <CheckCircle2 size={22} />
            Your Printout is Ready for Pickup!
          </div>
          <p style={{ marginTop: '0.3rem', fontSize: '0.92rem' }}>
            Order{' '}
            <strong>{readyOrders.map((o) => o.orderCode).join(', ')}</strong> is finished at the
            counter. Please visit the shop to collect your documents.
          </p>
        </div>
      )}

      {loading ? (
        <div className="card" style={{ textAlign: 'center', color: '#64748b' }}>
          Loading orders...
        </div>
      ) : orders.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', color: '#64748b' }}>
          <Clock size={28} style={{ marginBottom: '0.5rem', opacity: 0.6 }} />
          <div>Enter your phone number above to view live order updates.</div>
        </div>
      ) : (
        <div className="queue-list">
          {orders.map((order) => {
            const stepIdx = getStepIndex(order.status);
            return (
              <div
                key={order.id}
                className="card"
                data-testid={`customer-order-card-${order.orderCode}`}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '0.75rem',
                  }}
                >
                  <div>
                    <div className="order-meta">
                      <strong style={{ fontSize: '1.08rem' }}>{order.orderCode}</strong>
                      {order.urgent && <span className="urgent-pill">URGENT</span>}
                      <span
                        className={`status-badge status-${order.status}`}
                        data-testid={`customer-order-status-${order.orderCode}`}
                      >
                        {order.statusLabel}
                      </span>
                    </div>
                    <div style={{ fontWeight: 600 }}>{order.documentName}</div>
                    <div className="order-specs">
                      {order.paperSize} • {order.colorMode.toUpperCase()} • {order.sided}-sided •{' '}
                      {order.pages} pages × {order.copies} copies • Binding: {order.binding}
                    </div>
                  </div>

                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Total Bill</div>
                    <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#38bdf8' }}>
                      Rs. {order.totalPrice.toFixed(2)}
                    </div>
                  </div>
                </div>

                {order.status !== 'cancelled' && (
                  <div className="stepper">
                    <div className={`step-box ${stepIdx >= 0 ? 'done' : ''}`}>1. Placed</div>
                    <div className={`step-box ${stepIdx >= 1 ? 'done' : ''}`}>2. Accepted</div>
                    <div className={`step-box ${stepIdx >= 2 ? 'done' : ''}`}>
                      <Printer size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                      3. Printing
                    </div>
                    <div className={`step-box ${stepIdx >= 3 ? 'ready-done' : ''}`}>
                      4. Ready for Pickup
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
