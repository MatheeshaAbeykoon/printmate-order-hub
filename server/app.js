const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const { Server } = require('socket.io');

const { PRICING_CATALOG, calculatePrintPrice } = require('./pricing');
const { ORDER_STATUSES, STATUS_LABELS, createDatabase } = require('./db');
const { createPushService } = require('./push');
const { createSmsService } = require('./sms');

function normalizePhone(phone) {
  return String(phone || '').replace(/[\s-]/g, '').trim();
}

function isValidSriLankanOrIntlPhone(phone) {
  return /^(?:\+?\d{9,15}|0\d{9})$/.test(phone);
}

function createPrintMateServer(options = {}) {
  const dbPath =
    options.dbPath || path.join(__dirname, '..', 'data', 'printmate.db');
  const uploadDir =
    options.uploadDir || path.join(__dirname, '..', 'uploads');
  const vapidFilePath =
    options.vapidFilePath === undefined
      ? path.join(__dirname, '..', 'data', 'vapid.json')
      : options.vapidFilePath;

  fs.mkdirSync(uploadDir, { recursive: true });

  const store = createDatabase(dbPath);
  const pushService = createPushService({
    vapidFilePath,
    store,
    enableExpoNetworkPush: options.enableExpoNetworkPush !== false,
  });
  const smsService = createSmsService({ env: options.smsEnv || process.env });

  const app = express();
  const httpServer = http.createServer(app);
  const io = new Server(httpServer, {
    cors: { origin: '*' },
  });

  app.use(cors());
  app.use(express.json());

  io.on('connection', (socket) => {
    socket.on('join:shop', (ack) => {
      socket.join('role:shop');
      if (typeof ack === 'function') ack({ ok: true });
    });

    socket.on('join:customer', (phone, ack) => {
      const cleanPhone = normalizePhone(phone);
      if (cleanPhone) {
        socket.join(`customer:${cleanPhone}`);
      }
      if (typeof ack === 'function') ack({ ok: true });
    });
  });

  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadDir),
    filename: (_req, file, cb) => {
      const safeBase = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
      cb(null, `${Date.now()}-${safeBase}`);
    },
  });

  const upload = multer({
    storage,
    limits: { fileSize: 25 * 1024 * 1024 },
  });

  async function dispatchNotification(notifInput, orderSnapshot) {
    const notification = store.insertNotification(notifInput);
    let smsDelivery = null;

    if (notifInput.recipientRole === 'shop') {
      io.to('role:shop').emit('notification:new', {
        notification,
        order: orderSnapshot,
      });
    } else if (notifInput.recipientRole === 'customer' && notifInput.recipientPhone) {
      io.to(`customer:${notifInput.recipientPhone}`).emit('notification:new', {
        notification,
        order: orderSnapshot,
      });

      smsDelivery = await smsService.sendSms({
        toPhone: notifInput.recipientPhone,
        orderCode: notification.orderCode,
        message: `[PrintMate] ${notification.title} - ${notification.message}`,
      });
    }

    io.emit('orders:updated', { order: orderSnapshot });

    await pushService.sendWebPushToRecipient({
      role: notifInput.recipientRole,
      phone: notifInput.recipientPhone,
      payload: {
        title: notification.title,
        body: notification.message,
        orderCode: notification.orderCode,
        type: notification.type,
      },
    });

    return { notification, smsDelivery };
  }

  // SMS Gateway status & outbox log endpoint
  app.get('/api/sms/status', (_req, res) => {
    const cfg = smsService.getProviderConfig();
    res.json({
      configured: smsService.isGatewayConfigured(),
      provider: cfg.provider,
      outbox: smsService.getOutbox(),
    });
  });

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'printmate-order-hub' });
  });

  // Pricing catalog & live quote endpoint
  app.get('/api/pricing', (_req, res) => {
    res.json(PRICING_CATALOG);
  });

  app.post('/api/pricing/calculate', (req, res) => {
    try {
      const breakdown = calculatePrintPrice(req.body);
      res.json(breakdown);
    } catch (err) {
      res.status(err.statusCode || 400).json({
        error: err.message,
        details: err.details || [err.message],
      });
    }
  });

  // Web Push endpoints
  app.get('/api/push/vapid-public-key', (_req, res) => {
    res.json({ publicKey: pushService.publicKey });
  });

  app.post('/api/push/subscribe', (req, res) => {
    const { role, phone, subscription } = req.body || {};
    if (!['shop', 'customer'].includes(role) || !subscription || !subscription.endpoint) {
      return res.status(400).json({ error: 'Valid role and push subscription are required.' });
    }
    store.savePushSubscription({
      role,
      phone: phone ? normalizePhone(phone) : null,
      subscription,
    });
    return res.status(201).json({ subscribed: true });
  });

  // Mobile (React Native / Expo) push token registration endpoint
  app.post('/api/push/expo-token', (req, res) => {
    const { role, phone, token } = req.body || {};
    const tokenStr = String(token || '').trim();
    const isExpoToken = /^(ExponentPushToken|ExpoPushToken)\[.+\]$/.test(tokenStr);
    if (!['shop', 'customer'].includes(role) || !isExpoToken) {
      return res.status(400).json({
        error: 'Valid role (shop/customer) and ExponentPushToken[...] are required.',
      });
    }
    store.saveExpoPushToken({
      role,
      phone: phone ? normalizePhone(phone) : null,
      token: tokenStr,
    });
    return res.status(201).json({ registered: true });
  });

  // Create new print order (supports JSON or multipart/form-data with file)
  app.post('/api/orders', upload.single('file'), async (req, res) => {
    try {
      const body = req.body || {};
      const customerName = String(body.customerName || '').trim();
      const customerPhone = normalizePhone(body.customerPhone);
      const documentName = req.file
        ? req.file.originalname
        : String(body.documentName || '').trim();

      const validationErrors = [];
      if (customerName.length < 2) {
        validationErrors.push('customerName must be at least 2 characters.');
      }
      if (!isValidSriLankanOrIntlPhone(customerPhone)) {
        validationErrors.push('customerPhone must be a valid 10-digit or international phone number (e.g. 0771234567).');
      }
      if (!documentName) {
        validationErrors.push('Please upload a document or provide a documentName.');
      }

      const parseBool = (val) => val === true || val === 'true' || val === '1';

      let priceBreakdown;
      try {
        priceBreakdown = calculatePrintPrice({
          paperSize: body.paperSize || 'A4',
          colorMode: body.colorMode || 'bw',
          sided: body.sided || 'single',
          pages: Number(body.pages),
          copies: Number(body.copies),
          binding: body.binding || 'none',
          laminatedCover: parseBool(body.laminatedCover),
          urgent: parseBool(body.urgent),
        });
      } catch (priceErr) {
        validationErrors.push(...(priceErr.details || [priceErr.message]));
      }

      if (validationErrors.length > 0) {
        return res.status(400).json({
          error: validationErrors[0],
          details: validationErrors,
        });
      }

      const order = store.insertOrder({
        customerName,
        customerPhone,
        documentName,
        storedFilePath: req.file ? req.file.filename : null,
        paperSize: body.paperSize || 'A4',
        colorMode: body.colorMode || 'bw',
        sided: body.sided || 'single',
        pages: Number(body.pages),
        copies: Number(body.copies),
        binding: body.binding || 'none',
        laminatedCover: parseBool(body.laminatedCover),
        urgent: parseBool(body.urgent),
        notes: String(body.notes || '').trim(),
        totalPrice: priceBreakdown.totalPrice,
        priceBreakdown,
      });

      await dispatchNotification(
        {
          recipientRole: 'shop',
          orderId: order.id,
          orderCode: order.orderCode,
          title: `${order.urgent ? '[URGENT] ' : ''}New Order ${order.orderCode}`,
          message: `${order.customerName} ordered ${order.copies}x "${order.documentName}" (${order.pages}p, ${order.paperSize}, ${order.colorMode.toUpperCase()}) - Rs. ${order.totalPrice.toFixed(2)}`,
          type: order.urgent ? 'urgent_order' : 'new_order',
        },
        order
      );

      const customerDispatch = await dispatchNotification(
        {
          recipientRole: 'customer',
          recipientPhone: order.customerPhone,
          orderId: order.id,
          orderCode: order.orderCode,
          title: `Order ${order.orderCode} Received`,
          message: `Your order for "${order.documentName}" has been sent to the shop. Total: Rs. ${order.totalPrice.toFixed(2)}.`,
          type: 'order_confirmed',
        },
        order
      );

      return res.status(201).json({
        order,
        notification: customerDispatch.notification,
        smsDelivery: customerDispatch.smsDelivery,
      });
    } catch (err) {
      return res.status(500).json({ error: err.message || 'Internal server error' });
    }
  });

  // List orders (filterable by phone, orderCode, status)
  app.get('/api/orders', (req, res) => {
    const phone = req.query.phone ? normalizePhone(req.query.phone) : undefined;
    const orderCode = req.query.orderCode ? String(req.query.orderCode).trim() : undefined;
    const status = req.query.status ? String(req.query.status).trim() : undefined;

    const orders = store.listOrders({ phone, orderCode, status });
    res.json({ orders });
  });

  // Get single order by ID or Order Code
  app.get('/api/orders/:idOrCode', (req, res) => {
    const param = req.params.idOrCode;
    const order = /^\d+$/.test(param)
      ? store.getOrderById(Number(param))
      : store.getOrderByCode(param);

    if (!order) {
      return res.status(404).json({ error: `Order "${param}" not found.` });
    }
    return res.json({ order });
  });

  // Download uploaded file for an order
  app.get('/api/orders/:id/file', (req, res) => {
    const order = store.getOrderById(Number(req.params.id));
    if (!order || !order.storedFilePath) {
      return res.status(404).json({ error: 'Uploaded file not found for this order.' });
    }
    const fullPath = path.join(uploadDir, order.storedFilePath);
    if (!fs.existsSync(fullPath)) {
      return res.status(404).json({ error: 'File missing on disk.' });
    }
    return res.download(fullPath, order.documentName);
  });

  // Update order status & notify customer
  app.patch('/api/orders/:id/status', async (req, res) => {
    const id = Number(req.params.id);
    const { status } = req.body || {};

    if (!ORDER_STATUSES.includes(status)) {
      return res.status(400).json({
        error: `Invalid status "${status}". Allowed: ${ORDER_STATUSES.join(', ')}.`,
      });
    }

    const existing = store.getOrderById(id);
    if (!existing) {
      return res.status(404).json({ error: `Order #${id} not found.` });
    }

    const updated = store.updateOrderStatus(id, status);

    const statusMessages = {
      accepted: `Good news! Shop accepted your order ${updated.orderCode} ("${updated.documentName}").`,
      printing: `Your document "${updated.documentName}" (${updated.orderCode}) is now printing!`,
      ready: `Printout Ready! Order ${updated.orderCode} ("${updated.documentName}") is finished and ready for pickup. Amount due: Rs. ${updated.totalPrice.toFixed(2)}.`,
      completed: `Thank you! Order ${updated.orderCode} has been marked as picked up & completed.`,
      cancelled: `Order ${updated.orderCode} ("${updated.documentName}") was cancelled by the shop.`,
      pending: `Order ${updated.orderCode} moved back to pending queue.`,
    };

    const statusTitles = {
      accepted: `Order ${updated.orderCode} Accepted`,
      printing: `Printing Started (${updated.orderCode})`,
      ready: `Printout Ready for Pickup! (${updated.orderCode})`,
      completed: `Order ${updated.orderCode} Completed`,
      cancelled: `Order ${updated.orderCode} Cancelled`,
      pending: `Order ${updated.orderCode} Pending`,
    };

    const customerDispatch = await dispatchNotification(
      {
        recipientRole: 'customer',
        recipientPhone: updated.customerPhone,
        orderId: updated.id,
        orderCode: updated.orderCode,
        title: statusTitles[status] || `Order ${updated.orderCode}: ${STATUS_LABELS[status]}`,
        message: statusMessages[status],
        type: status === 'ready' ? 'order_ready' : `status_${status}`,
      },
      updated
    );

    return res.json({
      order: updated,
      notification: customerDispatch.notification,
      smsDelivery: customerDispatch.smsDelivery,
    });
  });

  // Notifications endpoints
  app.get('/api/notifications', (req, res) => {
    const role = req.query.role;
    const phone = req.query.phone ? normalizePhone(req.query.phone) : undefined;
    const notifications = store.listNotifications({ role, phone });
    res.json({ notifications });
  });

  app.patch('/api/notifications/read-all', (req, res) => {
    const { role, phone } = req.body || {};
    store.markAllNotificationsRead({
      role,
      phone: phone ? normalizePhone(phone) : undefined,
    });
    res.json({ ok: true });
  });

  app.patch('/api/notifications/:id/read', (req, res) => {
    const updated = store.markNotificationRead(Number(req.params.id));
    if (!updated) {
      return res.status(404).json({ error: 'Notification not found.' });
    }
    return res.json({ notification: updated });
  });

  // Serve static Vite build in production / E2E mode if dist exists
  const distDir = path.join(__dirname, '..', 'dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) return next();
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  return { app, httpServer, io, store };
}

module.exports = { createPrintMateServer };
