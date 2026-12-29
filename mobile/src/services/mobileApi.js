export function normalizeBaseUrl(url) {
  return String(url || '').trim().replace(/\/+$/, '');
}

export async function checkBackendHealth(baseUrl) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const res = await fetch(`${normalizeBaseUrl(baseUrl)}/api/health`, {
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return false;
    const data = await res.json();
    return data.status === 'ok';
  } catch {
    clearTimeout(timer);
    return false;
  }
}

export async function fetchMobilePricing(baseUrl) {
  const res = await fetch(`${normalizeBaseUrl(baseUrl)}/api/pricing`);
  if (!res.ok) throw new Error('Unable to load shop price list');
  return res.json();
}

export async function submitMobileOrder(baseUrl, payload, pickedFile = null) {
  const endpoint = `${normalizeBaseUrl(baseUrl)}/api/orders`;
  let options;

  if (pickedFile && pickedFile.uri) {
    const formData = new FormData();
    Object.entries(payload).forEach(([key, val]) => {
      formData.append(key, String(val));
    });
    formData.append('file', {
      uri: pickedFile.uri,
      name: pickedFile.name || payload.documentName || 'document.pdf',
      type: pickedFile.mimeType || 'application/octet-stream',
    });
    options = {
      method: 'POST',
      body: formData,
    };
  } else {
    options = {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    };
  }

  const res = await fetch(endpoint, options);
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Failed to send order to print shop');
  }
  return {
    order: data.order,
    notification: data.notification || null,
    smsDelivery: data.smsDelivery || null,
  };
}

export async function fetchMobileOrders(baseUrl, { phone, orderCode, status } = {}) {
  const params = new URLSearchParams();
  if (phone) params.set('phone', phone);
  if (orderCode) params.set('orderCode', orderCode);
  if (status && status !== 'all') params.set('status', status);
  const qs = params.toString();

  const res = await fetch(`${normalizeBaseUrl(baseUrl)}/api/orders${qs ? `?${qs}` : ''}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to load orders');
  return data.orders;
}

export async function patchMobileOrderStatus(baseUrl, orderId, status) {
  const res = await fetch(`${normalizeBaseUrl(baseUrl)}/api/orders/${orderId}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to update status');
  return data;
}

export async function fetchMobileNotifications(baseUrl, { role, phone } = {}) {
  const params = new URLSearchParams();
  if (role) params.set('role', role);
  if (phone) params.set('phone', phone);
  const res = await fetch(
    `${normalizeBaseUrl(baseUrl)}/api/notifications?${params.toString()}`
  );
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to load notifications');
  return data.notifications;
}

export async function markAllMobileNotificationsRead(baseUrl, { role, phone }) {
  await fetch(`${normalizeBaseUrl(baseUrl)}/api/notifications/read-all`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ role, phone }),
  });
}

export async function registerExpoPushToken(baseUrl, { role, phone, token }) {
  await fetch(`${normalizeBaseUrl(baseUrl)}/api/push/expo-token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ role, phone, token }),
  });
}
