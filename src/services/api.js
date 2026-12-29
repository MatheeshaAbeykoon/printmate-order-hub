export async function fetchPricingCatalog() {
  const res = await fetch('/api/pricing');
  if (!res.ok) throw new Error('Failed to load pricing catalog');
  return res.json();
}

export async function calculatePriceQuote(payload) {
  const res = await fetch('/api/pricing/calculate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Price calculation failed');
  return data;
}

export async function createPrintOrder(formDataOrJson) {
  const isFormData = formDataOrJson instanceof FormData;
  const res = await fetch('/api/orders', {
    method: 'POST',
    headers: isFormData ? undefined : { 'Content-Type': 'application/json' },
    body: isFormData ? formDataOrJson : JSON.stringify(formDataOrJson),
  });
  const data = await res.json();
  if (!res.ok) {
    const err = new Error(data.error || 'Failed to place order');
    err.details = data.details || [];
    throw err;
  }
  return {
    order: data.order,
    notification: data.notification || null,
    smsDelivery: data.smsDelivery || null,
  };
}

export function buildWhatsAppLink(phone, text) {
  const digits = String(phone || '').replace(/[^\d+]/g, '');
  let intl = digits.replace(/^\+/, '');
  if (/^0\d{9}$/.test(digits)) {
    intl = `94${digits.slice(1)}`;
  }
  return `https://wa.me/${intl}?text=${encodeURIComponent(text)}`;
}

export async function fetchOrders({ phone, orderCode, status } = {}) {
  const params = new URLSearchParams();
  if (phone) params.set('phone', phone);
  if (orderCode) params.set('orderCode', orderCode);
  if (status && status !== 'all') params.set('status', status);
  const qs = params.toString();
  const res = await fetch(`/api/orders${qs ? `?${qs}` : ''}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to load orders');
  return data.orders;
}

export async function updateOrderStatus(orderId, status) {
  const res = await fetch(`/api/orders/${orderId}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to update status');
  return data;
}

export async function fetchNotifications({ role, phone } = {}) {
  const params = new URLSearchParams();
  if (role) params.set('role', role);
  if (phone) params.set('phone', phone);
  const res = await fetch(`/api/notifications?${params.toString()}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to fetch notifications');
  return data.notifications;
}

export async function markAllNotificationsRead({ role, phone }) {
  await fetch('/api/notifications/read-all', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ role, phone }),
  });
}
