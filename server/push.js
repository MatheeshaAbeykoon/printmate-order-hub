const fs = require('node:fs');
const path = require('node:path');
const webpush = require('web-push');

function createPushService({ vapidFilePath, store }) {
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

  async function sendWebPushToRecipient({ role, phone = null, payload }) {
    const subs = store.getPushSubscriptions({ role, phone });
    const body = JSON.stringify(payload);

    await Promise.allSettled(
      subs.map(async (item) => {
        try {
          await webpush.sendNotification(item.subscription, body);
        } catch (err) {
          if (err && (err.statusCode === 404 || err.statusCode === 410)) {
            store.deletePushSubscription(item.endpoint);
          }
        }
      })
    );
  }

  return {
    publicKey: vapidKeys.publicKey,
    sendWebPushToRecipient,
  };
}

module.exports = { createPushService };
