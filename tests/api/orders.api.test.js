import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { io as createClientSocket } from 'socket.io-client';
import { createPrintMateServer } from '../../server/app.js';

describe('PrintMate REST API & Real-Time Socket.io — Integration Tests', () => {
  let serverCtx;
  let tempUploadDir;
  let baseUrl;

  beforeEach(async () => {
    tempUploadDir = fs.mkdtempSync(path.join(os.tmpdir(), 'printmate-test-uploads-'));
    serverCtx = createPrintMateServer({
      dbPath: ':memory:',
      uploadDir: tempUploadDir,
      vapidFilePath: null,
      enableExpoNetworkPush: false,
    });

    await new Promise((resolve) => {
      serverCtx.httpServer.listen(0, '127.0.0.1', () => {
        const { port } = serverCtx.httpServer.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  afterEach(async () => {
    await new Promise((resolve) => serverCtx.io.close(resolve));
    if (serverCtx.httpServer.listening) {
      await new Promise((resolve) => serverCtx.httpServer.close(resolve));
    }
    serverCtx.store.close();
    fs.rmSync(tempUploadDir, { recursive: true, force: true });
  });

  it('TC-API-01: GET /api/health and GET /api/pricing return service status and LKR catalog', async () => {
    const healthRes = await request(serverCtx.app).get('/api/health');
    expect(healthRes.status).toBe(200);
    expect(healthRes.body.status).toBe('ok');

    const pricingRes = await request(serverCtx.app).get('/api/pricing');
    expect(pricingRes.status).toBe(200);
    expect(pricingRes.body.currency).toBe('LKR');
    expect(pricingRes.body.perPageRates.A4.bw.single).toBe(15);
  });

  it('TC-API-02: POST /api/pricing/calculate returns live quote for valid payload and 400 for invalid payload', async () => {
    const okRes = await request(serverCtx.app)
      .post('/api/pricing/calculate')
      .send({
        paperSize: 'A4',
        colorMode: 'color',
        sided: 'single',
        pages: 5,
        copies: 2,
        binding: 'staple',
      });

    expect(okRes.status).toBe(200);
    // 10 * 60 + 2 * 10 = 620
    expect(okRes.body.totalPrice).toBe(620);

    const badRes = await request(serverCtx.app)
      .post('/api/pricing/calculate')
      .send({ pages: -1, copies: 1 });
    expect(badRes.status).toBe(400);
    expect(badRes.body.error).toMatch(/pages/);
  });

  it('TC-API-03: POST /api/orders creates an order, stores notification for shop & customer, and supports lookup', async () => {
    const createRes = await request(serverCtx.app)
      .post('/api/orders')
      .send({
        customerName: 'Nimal Silva',
        customerPhone: '0771234567',
        documentName: 'QA_Test_Plan_v2.pdf',
        paperSize: 'A4',
        colorMode: 'bw',
        sided: 'double',
        pages: 20,
        copies: 1,
        binding: 'spiral',
        laminatedCover: true,
        urgent: false,
        notes: 'Use black spiral ring',
      });

    expect(createRes.status).toBe(201);
    const { order } = createRes.body;
    expect(order.orderCode).toBe('PM-1001');
    // 20 * 12 = 240 + 180 + 120 = 540
    expect(order.totalPrice).toBe(540);
    expect(order.status).toBe('pending');

    // Lookup by orderCode
    const getRes = await request(serverCtx.app).get(`/api/orders/${order.orderCode}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.order.customerName).toBe('Nimal Silva');

    // Shop notification created automatically
    const shopNotifs = await request(serverCtx.app)
      .get('/api/notifications')
      .query({ role: 'shop' });
    expect(shopNotifs.status).toBe(200);
    expect(shopNotifs.body.notifications).toHaveLength(1);
    expect(shopNotifs.body.notifications[0].title).toContain('PM-1001');
  });

  it('TC-API-04: POST /api/orders supports multipart file upload and GET /api/orders/:id/file downloads it', async () => {
    const samplePdfContent = Buffer.from('%PDF-1.4 Fake Test Document Content');

    const res = await request(serverCtx.app)
      .post('/api/orders')
      .field('customerName', 'Dilani Perera')
      .field('customerPhone', '0719876543')
      .field('paperSize', 'A4')
      .field('colorMode', 'color')
      .field('sided', 'single')
      .field('pages', '4')
      .field('copies', '1')
      .attach('file', samplePdfContent, 'Lecture_Slides.pdf');

    expect(res.status).toBe(201);
    expect(res.body.order.hasUploadedFile).toBe(true);
    expect(res.body.order.documentName).toBe('Lecture_Slides.pdf');

    const downloadRes = await request(serverCtx.app).get(
      `/api/orders/${res.body.order.id}/file`
    );
    expect(downloadRes.status).toBe(200);
    expect(Buffer.from(downloadRes.body).toString()).toContain('%PDF-1.4');
  });

  it('TC-API-05: POST /api/orders rejects invalid phone numbers, missing customer names, and missing documents', async () => {
    const badRes = await request(serverCtx.app)
      .post('/api/orders')
      .send({
        customerName: 'A',
        customerPhone: '123',
        documentName: '',
        pages: 5,
        copies: 1,
      });

    expect(badRes.status).toBe(400);
    expect(badRes.body.details.length).toBeGreaterThanOrEqual(3);
  });

  it('TC-API-06: Urgent orders are prioritized at the top of the shop queue', async () => {
    await request(serverCtx.app).post('/api/orders').send({
      customerName: 'Normal Customer',
      customerPhone: '0771111111',
      documentName: 'Normal.pdf',
      pages: 5,
      copies: 1,
      urgent: false,
    });

    await request(serverCtx.app).post('/api/orders').send({
      customerName: 'Express Customer',
      customerPhone: '0772222222',
      documentName: 'Express.pdf',
      pages: 5,
      copies: 1,
      urgent: true,
    });

    const listRes = await request(serverCtx.app).get('/api/orders');
    expect(listRes.status).toBe(200);
    expect(listRes.body.orders[0].customerName).toBe('Express Customer');
    expect(listRes.body.orders[0].urgent).toBe(true);
  });

  it('TC-API-07: Real-Time WebSocket emits live notification to Shop on new order and to Customer when Ready for Pickup', async () => {
    const shopSocket = createClientSocket(baseUrl, {
      transports: ['websocket'],
      forceNew: true,
    });
    const customerSocket = createClientSocket(baseUrl, {
      transports: ['websocket'],
      forceNew: true,
    });

    try {
      await Promise.all([
        new Promise((res) => shopSocket.on('connect', res)),
        new Promise((res) => customerSocket.on('connect', res)),
      ]);

      await Promise.all([
        new Promise((res) => shopSocket.emit('join:shop', res)),
        new Promise((res) => customerSocket.emit('join:customer', '0765554444', res)),
      ]);

      const shopAlertPromise = new Promise((resolve) => {
        shopSocket.on('notification:new', (payload) => {
          if (payload.notification.recipientRole === 'shop') resolve(payload);
        });
      });

      const orderRes = await request(serverCtx.app).post('/api/orders').send({
        customerName: 'Tharindu Jayasuriya',
        customerPhone: '0765554444',
        documentName: 'Final_Report.pdf',
        pages: 15,
        copies: 1,
      });

      expect(orderRes.status).toBe(201);
      const shopAlert = await shopAlertPromise;
      expect(shopAlert.notification.title).toContain(orderRes.body.order.orderCode);

      // Now shop marks order as 'ready' -> customer receives instant completion alert
      const customerReadyPromise = new Promise((resolve) => {
        customerSocket.on('notification:new', (payload) => {
          if (payload.notification.type === 'order_ready') resolve(payload);
        });
      });

      const patchRes = await request(serverCtx.app)
        .patch(`/api/orders/${orderRes.body.order.id}/status`)
        .send({ status: 'ready' });

      expect(patchRes.status).toBe(200);
      expect(patchRes.body.order.status).toBe('ready');

      const customerAlert = await customerReadyPromise;
      expect(customerAlert.notification.title).toContain('Printout Ready for Pickup!');
      expect(customerAlert.order.status).toBe('ready');
    } finally {
      shopSocket.disconnect();
      customerSocket.disconnect();
    }
  });

  it('TC-API-08: PATCH /api/orders/:id/status rejects invalid status values and unknown order IDs', async () => {
    const invalidStatus = await request(serverCtx.app)
      .patch('/api/orders/1/status')
      .send({ status: 'teleported' });
    expect(invalidStatus.status).toBe(400);

    const missingOrder = await request(serverCtx.app)
      .patch('/api/orders/9999/status')
      .send({ status: 'ready' });
    expect(missingOrder.status).toBe(404);
  });

  it('TC-API-09: Web Push VAPID public key & subscription endpoints work cleanly', async () => {
    const keyRes = await request(serverCtx.app).get('/api/push/vapid-public-key');
    expect(keyRes.status).toBe(200);
    expect(typeof keyRes.body.publicKey).toBe('string');

    const subRes = await request(serverCtx.app)
      .post('/api/push/subscribe')
      .send({
        role: 'customer',
        phone: '0771234567',
        subscription: {
          endpoint: 'https://fcm.googleapis.com/fcm/send/mock-endpoint-1',
          keys: { p256dh: 'mock', auth: 'mock' },
        },
      });
    expect(subRes.status).toBe(201);
  });

  it('TC-API-10: Mobile Expo Push Token registration validates ExponentPushToken format', async () => {
    const validRes = await request(serverCtx.app)
      .post('/api/push/expo-token')
      .send({
        role: 'customer',
        phone: '0771234567',
        token: 'ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]',
      });
    expect(validRes.status).toBe(201);
    expect(validRes.body.registered).toBe(true);

    const invalidRes = await request(serverCtx.app)
      .post('/api/push/expo-token')
      .send({
        role: 'customer',
        phone: '0771234567',
        token: 'not-an-expo-token',
      });
    expect(invalidRes.status).toBe(400);
  });

  it('TC-API-11: Order creation logs Sri Lankan E.164 SMS dispatch in /api/sms/status outbox when no paid gateway key is set', async () => {
    const createRes = await request(serverCtx.app)
      .post('/api/orders')
      .send({
        customerName: 'Kasun Perera',
        customerPhone: '0771234567',
        documentName: 'SMS_Test.pdf',
        pages: 5,
        copies: 1,
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.smsDelivery.to).toBe('94771234567');
    expect(createRes.body.smsDelivery.status).toBe('simulated_no_api_key');

    const smsRes = await request(serverCtx.app).get('/api/sms/status');
    expect(smsRes.status).toBe(200);
    expect(smsRes.body.configured).toBe(false);
    expect(smsRes.body.outbox.length).toBeGreaterThanOrEqual(1);
    expect(smsRes.body.outbox[0].to).toBe('94771234567');
  });
});
