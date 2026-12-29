const fs = require('node:fs');
const path = require('node:path');

function loadDotEnvIfPresent() {
  const envPath = path.join(__dirname, '..', '.env');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim().replace(/^['"]|['"]$/g, '');
    if (key && process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

/**
 * Formats Sri Lankan local numbers (0771234567 -> 94771234567) for SMS Gateways & WhatsApp.
 */
function formatSriLankanE164(phone) {
  const digits = String(phone || '').replace(/[^\d+]/g, '');
  if (/^0\d{9}$/.test(digits)) {
    return `94${digits.slice(1)}`;
  }
  if (/^\+94\d{9}$/.test(digits)) {
    return digits.slice(1);
  }
  if (/^94\d{9}$/.test(digits)) {
    return digits;
  }
  return digits.replace(/^\+/, '');
}

function createSmsService({ env = process.env } = {}) {
  loadDotEnvIfPresent();

  const outbox = [];

  function getProviderConfig() {
    const provider = String(env.SMS_PROVIDER || 'none').toLowerCase().trim();
    return {
      provider,
      notifyUserId: env.NOTIFYLK_USER_ID || '',
      notifyApiKey: env.NOTIFYLK_API_KEY || '',
      notifySenderId: env.NOTIFYLK_SENDER_ID || 'NotifyDEMO',
      textlkApiToken: env.TEXTLK_API_TOKEN || '',
      textlkSenderId: env.TEXTLK_SENDER_ID || 'TextLKDemo',
      twilioSid: env.TWILIO_ACCOUNT_SID || '',
      twilioToken: env.TWILIO_AUTH_TOKEN || '',
      twilioFrom: env.TWILIO_FROM_NUMBER || '',
    };
  }

  function isGatewayConfigured() {
    const cfg = getProviderConfig();
    if (cfg.provider === 'notifylk') {
      return Boolean(cfg.notifyUserId && cfg.notifyApiKey);
    }
    if (cfg.provider === 'textlk') {
      return Boolean(cfg.textlkApiToken);
    }
    if (cfg.provider === 'twilio') {
      return Boolean(cfg.twilioSid && cfg.twilioToken && cfg.twilioFrom);
    }
    return false;
  }

  async function sendSms({ toPhone, message, orderCode = null }) {
    const cfg = getProviderConfig();
    const formattedTo = formatSriLankanE164(toPhone);
    const timestamp = new Date().toISOString();

    if (!isGatewayConfigured()) {
      const entry = {
        id: outbox.length + 1,
        to: formattedTo,
        orderCode,
        message,
        provider: 'simulated',
        status: 'simulated_no_api_key',
        reason:
          'No SMS Gateway API key configured in .env (set NOTIFYLK_API_KEY, TEXTLK_API_TOKEN, or TWILIO credentials to send real carrier SMS).',
        createdAt: timestamp,
      };
      outbox.unshift(entry);
      return entry;
    }

    try {
      if (cfg.provider === 'notifylk') {
        const params = new URLSearchParams({
          user_id: cfg.notifyUserId,
          api_key: cfg.notifyApiKey,
          sender_id: cfg.notifySenderId,
          to: formattedTo,
          message,
        });
        const res = await fetch(`https://app.notify.lk/api/v1/send?${params.toString()}`);
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.message || `Notify.lk HTTP ${res.status}`);
        }
      } else if (cfg.provider === 'textlk') {
        const res = await fetch('https://app.text.lk/api/v3/sms/send', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${cfg.textlkApiToken}`,
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({
            recipient: formattedTo,
            sender_id: cfg.textlkSenderId,
            type: 'plain',
            message,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.message || `Text.lk HTTP ${res.status}`);
        }
      } else if (cfg.provider === 'twilio') {
        const auth = Buffer.from(`${cfg.twilioSid}:${cfg.twilioToken}`).toString('base64');
        const body = new URLSearchParams({
          To: `+${formattedTo}`,
          From: cfg.twilioFrom,
          Body: message,
        });
        const res = await fetch(
          `https://api.twilio.com/2010-04-01/Accounts/${cfg.twilioSid}/Messages.json`,
          {
            method: 'POST',
            headers: {
              Authorization: `Basic ${auth}`,
              'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: body.toString(),
          }
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.message || `Twilio HTTP ${res.status}`);
        }
      }

      const entry = {
        id: outbox.length + 1,
        to: formattedTo,
        orderCode,
        message,
        provider: cfg.provider,
        status: 'sent',
        createdAt: timestamp,
      };
      outbox.unshift(entry);
      return entry;
    } catch (err) {
      const entry = {
        id: outbox.length + 1,
        to: formattedTo,
        orderCode,
        message,
        provider: cfg.provider,
        status: 'failed',
        reason: err.message,
        createdAt: timestamp,
      };
      outbox.unshift(entry);
      return entry;
    }
  }

  return {
    isGatewayConfigured,
    getProviderConfig,
    sendSms,
    getOutbox: () => outbox.slice(0, 50),
  };
}

module.exports = {
  formatSriLankanE164,
  createSmsService,
};
