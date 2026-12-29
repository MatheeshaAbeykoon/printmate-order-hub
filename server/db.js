const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const ORDER_STATUSES = [
  'pending',
  'accepted',
  'printing',
  'ready',
  'completed',
  'cancelled',
];

const STATUS_LABELS = {
  pending: 'Order Placed',
  accepted: 'Accepted by Shop',
  printing: 'Printing in Progress',
  ready: 'Ready for Pickup',
  completed: 'Picked Up / Completed',
  cancelled: 'Cancelled',
};

function createDatabase(dbPath) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_code TEXT NOT NULL UNIQUE,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      document_name TEXT NOT NULL,
      stored_file_path TEXT,
      paper_size TEXT NOT NULL,
      color_mode TEXT NOT NULL,
      sided TEXT NOT NULL,
      pages INTEGER NOT NULL,
      copies INTEGER NOT NULL,
      binding TEXT NOT NULL DEFAULT 'none',
      laminated_cover INTEGER NOT NULL DEFAULT 0,
      urgent INTEGER NOT NULL DEFAULT 0,
      notes TEXT DEFAULT '',
      total_price REAL NOT NULL,
      price_breakdown_json TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      recipient_role TEXT NOT NULL,
      recipient_phone TEXT,
      order_id INTEGER,
      order_code TEXT,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      type TEXT NOT NULL,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS push_subscriptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      endpoint TEXT NOT NULL UNIQUE,
      role TEXT NOT NULL,
      phone TEXT,
      subscription_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS expo_push_tokens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      token TEXT NOT NULL UNIQUE,
      role TEXT NOT NULL,
      phone TEXT,
      created_at TEXT NOT NULL
    );
  `);

  function mapOrderRow(row) {
    if (!row) return null;
    return {
      id: row.id,
      orderCode: row.order_code,
      customerName: row.customer_name,
      customerPhone: row.customer_phone,
      documentName: row.document_name,
      hasUploadedFile: Boolean(row.stored_file_path),
      storedFilePath: row.stored_file_path,
      paperSize: row.paper_size,
      colorMode: row.color_mode,
      sided: row.sided,
      pages: row.pages,
      copies: row.copies,
      binding: row.binding,
      laminatedCover: Boolean(row.laminated_cover),
      urgent: Boolean(row.urgent),
      notes: row.notes || '',
      totalPrice: row.total_price,
      priceBreakdown: JSON.parse(row.price_breakdown_json),
      status: row.status,
      statusLabel: STATUS_LABELS[row.status] || row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  function mapNotificationRow(row) {
    if (!row) return null;
    return {
      id: row.id,
      recipientRole: row.recipient_role,
      recipientPhone: row.recipient_phone,
      orderId: row.order_id,
      orderCode: row.order_code,
      title: row.title,
      message: row.message,
      type: row.type,
      isRead: Boolean(row.is_read),
      createdAt: row.created_at,
    };
  }

  function insertOrder(data) {
    const now = new Date().toISOString();
    const tempCode = `TMP-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    const stmt = db.prepare(`
      INSERT INTO orders (
        order_code, customer_name, customer_phone, document_name, stored_file_path,
        paper_size, color_mode, sided, pages, copies, binding, laminated_cover,
        urgent, notes, total_price, price_breakdown_json, status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)
    `);

    const result = stmt.run(
      tempCode,
      data.customerName,
      data.customerPhone,
      data.documentName,
      data.storedFilePath || null,
      data.paperSize,
      data.colorMode,
      data.sided,
      data.pages,
      data.copies,
      data.binding,
      data.laminatedCover ? 1 : 0,
      data.urgent ? 1 : 0,
      data.notes || '',
      data.totalPrice,
      JSON.stringify(data.priceBreakdown),
      now,
      now
    );

    const id = Number(result.lastInsertRowid);
    const orderCode = `PM-${String(1000 + id)}`;
    db.prepare('UPDATE orders SET order_code = ? WHERE id = ?').run(orderCode, id);

    return getOrderById(id);
  }

  function getOrderById(id) {
    const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(Number(id));
    return mapOrderRow(row);
  }

  function getOrderByCode(orderCode) {
    const row = db
      .prepare('SELECT * FROM orders WHERE UPPER(order_code) = UPPER(?)')
      .get(String(orderCode).trim());
    return mapOrderRow(row);
  }

  function listOrders({ phone, orderCode, status } = {}) {
    const clauses = [];
    const params = [];

    if (phone) {
      clauses.push('customer_phone = ?');
      params.push(String(phone).trim());
    }
    if (orderCode) {
      clauses.push('UPPER(order_code) = UPPER(?)');
      params.push(String(orderCode).trim());
    }
    if (status && status !== 'all') {
      clauses.push('status = ?');
      params.push(String(status).trim());
    }

    const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const rows = db
      .prepare(`SELECT * FROM orders ${whereSql} ORDER BY urgent DESC, id DESC`)
      .all(...params);
    return rows.map(mapOrderRow);
  }

  function updateOrderStatus(id, nextStatus) {
    const now = new Date().toISOString();
    db.prepare('UPDATE orders SET status = ?, updated_at = ? WHERE id = ?').run(
      nextStatus,
      now,
      Number(id)
    );
    return getOrderById(id);
  }

  function insertNotification({
    recipientRole,
    recipientPhone = null,
    orderId = null,
    orderCode = null,
    title,
    message,
    type = 'info',
  }) {
    const now = new Date().toISOString();
    const result = db
      .prepare(`
        INSERT INTO notifications (
          recipient_role, recipient_phone, order_id, order_code, title, message, type, is_read, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)
      `)
      .run(recipientRole, recipientPhone, orderId, orderCode, title, message, type, now);

    const row = db
      .prepare('SELECT * FROM notifications WHERE id = ?')
      .get(Number(result.lastInsertRowid));
    return mapNotificationRow(row);
  }

  function listNotifications({ role, phone, limit = 30 } = {}) {
    if (role === 'shop') {
      return db
        .prepare('SELECT * FROM notifications WHERE recipient_role = ? ORDER BY id DESC LIMIT ?')
        .all('shop', Number(limit))
        .map(mapNotificationRow);
    }

    if (role === 'customer' && phone) {
      return db
        .prepare(
          'SELECT * FROM notifications WHERE recipient_role = ? AND recipient_phone = ? ORDER BY id DESC LIMIT ?'
        )
        .all('customer', String(phone).trim(), Number(limit))
        .map(mapNotificationRow);
    }

    return db
      .prepare('SELECT * FROM notifications ORDER BY id DESC LIMIT ?')
      .all(Number(limit))
      .map(mapNotificationRow);
  }

  function markNotificationRead(id) {
    db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ?').run(Number(id));
    const row = db.prepare('SELECT * FROM notifications WHERE id = ?').get(Number(id));
    return mapNotificationRow(row);
  }

  function markAllNotificationsRead({ role, phone } = {}) {
    if (role === 'shop') {
      db.prepare('UPDATE notifications SET is_read = 1 WHERE recipient_role = ?').run('shop');
    } else if (role === 'customer' && phone) {
      db.prepare(
        'UPDATE notifications SET is_read = 1 WHERE recipient_role = ? AND recipient_phone = ?'
      ).run('customer', String(phone).trim());
    }
  }

  function savePushSubscription({ role, phone = null, subscription }) {
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO push_subscriptions (endpoint, role, phone, subscription_json, created_at)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(endpoint) DO UPDATE SET
        role = excluded.role,
        phone = excluded.phone,
        subscription_json = excluded.subscription_json
    `).run(subscription.endpoint, role, phone, JSON.stringify(subscription), now);
  }

  function getPushSubscriptions({ role, phone = null }) {
    if (role === 'shop') {
      return db
        .prepare('SELECT * FROM push_subscriptions WHERE role = ?')
        .all('shop')
        .map((r) => ({ id: r.id, endpoint: r.endpoint, subscription: JSON.parse(r.subscription_json) }));
    }
    if (role === 'customer' && phone) {
      return db
        .prepare('SELECT * FROM push_subscriptions WHERE role = ? AND phone = ?')
        .all('customer', String(phone).trim())
        .map((r) => ({ id: r.id, endpoint: r.endpoint, subscription: JSON.parse(r.subscription_json) }));
    }
    return [];
  }

  function deletePushSubscription(endpoint) {
    db.prepare('DELETE FROM push_subscriptions WHERE endpoint = ?').run(endpoint);
  }

  function saveExpoPushToken({ role, phone = null, token }) {
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO expo_push_tokens (token, role, phone, created_at)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(token) DO UPDATE SET
        role = excluded.role,
        phone = excluded.phone
    `).run(token, role, phone, now);
  }

  function getExpoPushTokens({ role, phone = null }) {
    if (role === 'shop') {
      return db
        .prepare('SELECT token FROM expo_push_tokens WHERE role = ?')
        .all('shop')
        .map((r) => r.token);
    }
    if (role === 'customer' && phone) {
      return db
        .prepare('SELECT token FROM expo_push_tokens WHERE role = ? AND phone = ?')
        .all('customer', String(phone).trim())
        .map((r) => r.token);
    }
    return [];
  }

  function close() {
    db.close();
  }

  return {
    db,
    insertOrder,
    getOrderById,
    getOrderByCode,
    listOrders,
    updateOrderStatus,
    insertNotification,
    listNotifications,
    markNotificationRead,
    markAllNotificationsRead,
    savePushSubscription,
    getPushSubscriptions,
    deletePushSubscription,
    saveExpoPushToken,
    getExpoPushTokens,
    close,
  };
}

module.exports = {
  ORDER_STATUSES,
  STATUS_LABELS,
  createDatabase,
};
