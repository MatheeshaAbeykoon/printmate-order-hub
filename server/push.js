const fs = require('node:fs');
const path = require('node:path');
const webpush = require('web-push');

function createPushService({ vapidFilePath, store, enableExpoNetworkPush = true }) {
  let vapidKeys;

  if (vapidFilePath && fs.existsSync(vapidFilePath)) {
    vapidKeys = JSON.parse(fs.readFileSync(vapidFilePath, 'utf8'));
  } else {
    vapidKeys = webpush.generateVAPIDKeys();
    if (vapidFilePath) {
      fs.mkdirSync(path.dirname(vapidFilePath), { recursive: true });
      fs.writeFileSync(vapidFilePath, JSON.stringify(vapidKeys, null, 2), 'utf8');
    }
  }

  webpush.setVapidDetails(
    'mailto:support@printmate-shop.local',
    vapidKeys.publicKey,
    vapidKeys.privateKey
  );

  async function sendExpoPushToRecipient({ role, phone = null, payload }) {
    if (!enableExpoNetworkPush) return;
    const tokens = store.getExpoPushTokens({ role, phone });
    if (!tokens || tokens.length === 0) return;

    const messages = tokens.map((to) => ({
      to,
      sound: 'default',
      title: payload.title,
      body: payload.body,
      data: payload,
    }));

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3500);
      await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(messages),
        signal: controller.signal,
      });
      clearTimeout(timeout);
    } catch {
      // Ignore offline/push gateway errors; Socket.io + local notifications still deliver live
    }
  }

  async function sendWebPushToRecipient({ role, phone = null, payload }) {
    const subs = store.getPushSubscriptions({ role, phone });
    const body = JSON.stringify(payload);

    await Promise.allSettled([
      ...subs.map(async (item) => {
        try {
          await webpush.sendNotification(item.subscription, body);
        } catch (err) {
          if (err && (err.statusCode === 404 || err.statusCode === 410)) {
            store.deletePushSubscription(item.endpoint);
          }
        }
      }),
      sendExpoPushToRecipient({ role, phone, payload }),
    ]);
  }

  return {
    publicKey: vapidKeys.publicKey,
    sendWebPushToRecipient,
    sendExpoPushToRecipient,
  };
}

module.exports = { createPushService };
