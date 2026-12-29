import React, { useEffect, useState } from 'react';
import { Download, RefreshCw, MessageCircle } from 'lucide-react';
import { fetchOrders, updateOrderStatus, buildWhatsAppLink } from '../services/api';

const FILTERS = [
  { key: 'all', label: 'All Orders' },
  { key: 'pending', label: 'Pending' },
  { key: 'accepted', label: 'Accepted' },
  { key: 'printing', label: 'Printing' },
  { key: 'ready', label: 'Ready for Pickup' },
  { key: 'completed', label: 'Completed' },
];

export default function ShopDashboard({ refreshTrigger }) {
  const [orders, setOrders] = useState([]);
  const [filter, setFilter] = useState('all');
  const [updatingId, setUpdatingId] = useState(null);

  async function loadQueue() {
    try {
      const list = await fetchOrders();
      setOrders(list);
    } catch {
      // ignore transient load error
    }
  }

  useEffect(() => {
    loadQueue();
  }, [refreshTrigger]);

  async function handleStatusChange(orderId, nextStatus) {
    setUpdatingId(orderId);
    try {
      await updateOrderStatus(orderId, nextStatus);
      await loadQueue();
    } finally {
      setUpdatingId(null);
    }
  }

  const pendingCount = orders.filter((o) => o.status === 'pending').length;
  const printingCount = orders.filter((o) => ['accepted', 'printing'].includes(o.status)).length;
  const readyCount = orders.filter((o) => o.status === 'ready').length;
  const totalRevenue = orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((sum, o) => sum + o.totalPrice, 0);

  const visibleOrders =
    filter === 'all' ? orders : orders.filter((o) => o.status === filter);

  return (
    <div>
      <div className="page-hero">
        <div>
          <h1>Print Shop Live Queue</h1>
          <p>
            Manage incoming customer printout orders and send instant status & pickup notifications.
          </p>
        </div>
        <button type="button" className="btn-secondary" onClick={loadQueue}>
          <RefreshCw size={15} />
          Refresh Queue
        </button>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">New / Pending</div>
          <div className="kpi-value" data-testid="kpi-pending">
            {pendingCount}
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">In Progress</div>
          <div className="kpi-value" data-testid="kpi-printing">
            {printingCount}
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Ready for Pickup</div>
          <div className="kpi-value" style={{ color: '#34d399' }} data-testid="kpi-ready">
            {readyCount}
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Active Queue Value</div>
          <div className="kpi-value" style={{ color: '#38bdf8' }} data-testid="kpi-revenue">
            Rs. {totalRevenue.toFixed(0)}
          </div>
        </div>
      </div>

      <div className="filter-bar">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            data-testid={`filter-${f.key}`}
            className={`filter-pill ${filter === f.key ? 'active' : ''}`}
            onClick={() => setFilter(f.key)}
          >
            {f.label}
          </button>
        ))}
      </div>

      {visibleOrders.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', color: '#64748b' }}>
          No print orders in this view yet.
        </div>
      ) : (
        <div className="queue-list">
          {visibleOrders.map((order) => (
            <div
              key={order.id}
              className={`order-card ${order.urgent ? 'urgent' : ''}`}
              data-testid={`shop-order-card-${order.orderCode}`}
            >
              <div>
                <div className="order-meta">
                  <strong style={{ fontSize: '1.08rem' }}>{order.orderCode}</strong>
                  {order.urgent && <span className="urgent-pill">URGENT EXPRESS</span>}
                  <span
                    className={`status-badge status-${order.status}`}
                    data-testid={`shop-order-status-${order.orderCode}`}
                  >
                    {order.statusLabel}
                  </span>
                </div>

                <div style={{ fontWeight: 700, fontSize: '0.98rem' }}>
                  {order.documentName}
                  {order.hasUploadedFile && (
                    <a
                      href={`/api/orders/${order.id}/file`}
                      style={{
                        marginLeft: '0.65rem',
                        fontSize: '0.8rem',
                        color: '#38bdf8',
                        textDecoration: 'none',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.25rem',
                      }}
                    >
                      <Download size={14} />
                      Download File
                    </a>
                  )}
                </div>

                <div className="order-specs">
                  Customer: <strong>{order.customerName}</strong> ({order.customerPhone})
                </div>
                <div className="order-specs">
                  Specs: <strong>{order.paperSize}</strong> •{' '}
                  <strong>{order.colorMode.toUpperCase()}</strong> • {order.sided}-sided •{' '}
                  <strong>
                    {order.pages}p × {order.copies} copies
                  </strong>{' '}
                  ({order.pages * order.copies} total pages) • Binding: {order.binding}
                  {order.laminatedCover ? ' • Laminated Cover' : ''}
                </div>
                {order.notes && (
                  <div className="order-note-box">
                    Note: {order.notes}
                  </div>
                )}
              </div>

              <div className="order-actions">
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '0.76rem', color: '#64748b' }}>Amount</div>
                  <div style={{ fontSize: '1.3rem', fontWeight: 800 }}>
                    Rs. {order.totalPrice.toFixed(2)}
                  </div>
                </div>

                <div className="action-btns">
                  {order.status === 'pending' && (
                    <button
                      type="button"
                      className="action-btn accept"
                      disabled={updatingId === order.id}
                      data-testid={`btn-accept-${order.orderCode}`}
                      onClick={() => handleStatusChange(order.id, 'accepted')}
                    >
                      Accept Order
                    </button>
                  )}

                  {['pending', 'accepted'].includes(order.status) && (
                    <button
                      type="button"
                      className="action-btn print"
                      disabled={updatingId === order.id}
                      data-testid={`btn-printing-${order.orderCode}`}
                      onClick={() => handleStatusChange(order.id, 'printing')}
                    >
                      Start Printing
                    </button>
                  )}

                  {['pending', 'accepted', 'printing'].includes(order.status) && (
                    <button
                      type="button"
                      className="action-btn ready"
                      disabled={updatingId === order.id}
                      data-testid={`btn-ready-${order.orderCode}`}
                      onClick={() => handleStatusChange(order.id, 'ready')}
                    >
                      Mark Ready (Notify Customer)
                    </button>
                  )}

                  {order.status === 'ready' && (
                    <button
                      type="button"
                      className="action-btn complete"
                      disabled={updatingId === order.id}
                      data-testid={`btn-complete-${order.orderCode}`}
                      onClick={() => handleStatusChange(order.id, 'completed')}
                    >
                      Complete Pickup
                    </button>
                  )}

                  {!['completed', 'cancelled'].includes(order.status) && (
                    <button
                      type="button"
                      className="action-btn cancel"
                      disabled={updatingId === order.id}
                      data-testid={`btn-cancel-${order.orderCode}`}
                      onClick={() => handleStatusChange(order.id, 'cancelled')}
                    >
                      Cancel
                    </button>
                  )}

                  <a
                    href={buildWhatsAppLink(
                      order.customerPhone,
                      order.status === 'ready'
                        ? `Hello ${order.customerName}! Your printout order ${order.orderCode} ("${order.documentName}") is READY FOR PICKUP at PrintMate Shop. Total: Rs. ${order.totalPrice.toFixed(2)}.`
                        : `Hello ${order.customerName}, your PrintMate order ${order.orderCode} ("${order.documentName}") status is now: ${order.statusLabel}. Total: Rs. ${order.totalPrice.toFixed(2)}.`
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="action-btn ready"
                    style={{
                      textDecoration: 'none',
                      background: 'rgba(16, 185, 129, 0.22)',
                      borderColor: 'rgba(52, 211, 153, 0.55)',
                      color: '#6ee7b7',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.3rem',
                    }}
                    data-testid={`btn-whatsapp-${order.orderCode}`}
                  >
                    <MessageCircle size={14} />
                    WhatsApp Alert
                  </a>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
