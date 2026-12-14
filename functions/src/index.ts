import { initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions/v2';
import { onDocumentCreated } from 'firebase-functions/v2/firestore';
import * as nodemailer from 'nodemailer';

initializeApp();
const db = getFirestore();

interface GuardianDoc {
  name?: string;
  phone?: string;
  email?: string;
  relation?: string;
}

interface SosAlertDoc {
  userId?: string;
  userName?: string;
  phone?: string;
  tripId?: string | null;
  latitude?: number;
  longitude?: number;
  address?: string;
  message?: string;
  guardianEmails?: string[];
}

async function sendTwilioMessage(
  to: string,
  from: string,
  body: string,
): Promise<boolean> {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  if (!sid || !token || !from) return false;

  const authHeader = Buffer.from(`${sid}:${token}`).toString('base64');
  const params = new URLSearchParams({ To: to, From: from, Body: body });

  const res = await fetch(
    `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`,
    {
      method: 'POST',
      headers: {
        Authorization: `Basic ${authHeader}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: params.toString(),
    },
  );

  if (!res.ok) {
    const errText = await res.text();
    logger.warn('Twilio message failed', { to, status: res.status, errText });
    return false;
  }
  return true;
}

export const dispatchSosNotifications = onDocumentCreated(
  'sosAlerts/{alertId}',
  async (event) => {
    const snap = event.data;
    if (!snap) return;

    const alertId = event.params.alertId;
    const data = snap.data() as SosAlertDoc;
    const userId = data.userId;
    if (!userId) return;

    const lat = Number(data.latitude || 0);
    const lng = Number(data.longitude || 0);
    const userName = data.userName || 'SafeRoute Traveler';
    const address = data.address || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
    const message = data.message || 'Emergency SOS triggered.';
    const osmLink = `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=16/${lat}/${lng}`;
    const googleMapsLink = `https://maps.google.com/?q=${lat},${lng}`;

    // Collect guardian contacts from users/{userId}/guardians
    const guardiansSnap = await db
      .collection('users')
      .doc(userId)
      .collection('guardians')
      .get();

    const phones = new Set<string>();
    const emails = new Set<string>(
      Array.isArray(data.guardianEmails) ? data.guardianEmails : [],
    );

    for (const gDoc of guardiansSnap.docs) {
      const g = gDoc.data() as GuardianDoc;
      if (g.phone && g.phone.trim().length >= 3) {
        phones.add(g.phone.replace(/[^\d+]/g, ''));
      }
      if (g.email && g.email.includes('@')) {
        emails.add(g.email.trim());
      }
    }

    const smsBody = `URGENT SOS from ${userName}! ${message} Location: ${address} (${lat.toFixed(
      5,
    )}, ${lng.toFixed(5)}). Map: ${googleMapsLink}`;

    // 1. Send Emails via SMTP if configured
    let emailSentCount = 0;
    const smtpUser = process.env.SMTP_USER;
    const smtpPass = process.env.SMTP_PASS;
    if (smtpUser && smtpPass && emails.size > 0) {
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST || 'smtp.gmail.com',
        port: Number(process.env.SMTP_PORT || 465),
        secure: Number(process.env.SMTP_PORT || 465) === 465,
        auth: { user: smtpUser, pass: smtpPass },
      });

      const recipientList = Array.from(emails);
      try {
        await transporter.sendMail({
          from: process.env.SMTP_FROM || `SafeRoute SOS <${smtpUser}>`,
          to: recipientList.join(','),
          subject: `URGENT SOS ALERT: ${userName} needs help`,
          text: `${smsBody}\nOpenStreetMap: ${osmLink}`,
          html: `
            <div style="font-family:sans-serif;max-width:540px;margin:0 auto;padding:20px;border:2px solid #dc2626;border-radius:12px;">
              <h2 style="color:#dc2626;margin-top:0;">URGENT SafeRoute SOS Alert</h2>
              <p><strong>Traveler:</strong> ${userName}</p>
              <p><strong>Details:</strong> ${message}</p>
              <p><strong>Location:</strong> ${address} (${lat.toFixed(5)}, ${lng.toFixed(5)})</p>
              <p style="margin-top:16px;">
                <a href="${googleMapsLink}" style="background:#dc2626;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none;font-weight:bold;">
                  Open Live Location on Map
                </a>
              </p>
            </div>
          `,
        });
        emailSentCount = recipientList.length;
      } catch (err) {
        logger.error('Failed sending SOS email alert', err);
      }
    }

    // 2. Send SMS & WhatsApp via Twilio if configured
    let smsSentCount = 0;
    let whatsappSentCount = 0;
    const smsFrom = process.env.TWILIO_FROM_NUMBER;
    const waFrom = process.env.TWILIO_WHATSAPP_FROM;

    for (const phone of phones) {
      if (smsFrom) {
        const ok = await sendTwilioMessage(phone, smsFrom, smsBody);
        if (ok) smsSentCount += 1;
      }
      if (waFrom) {
        const waTo = phone.startsWith('whatsapp:') ? phone : `whatsapp:${phone}`;
        const waSender = waFrom.startsWith('whatsapp:')
          ? waFrom
          : `whatsapp:${waFrom}`;
        const ok = await sendTwilioMessage(waTo, waSender, smsBody);
        if (ok) whatsappSentCount += 1;
      }
    }

    // 3. Record server-side dispatch audit log
    await db
      .collection('sosAlerts')
      .doc(alertId)
      .collection('dispatchLogs')
      .add({
        emailRecipients: Array.from(emails),
        phoneRecipients: Array.from(phones),
        emailSentCount,
        smsSentCount,
        whatsappSentCount,
        dispatchedAt: FieldValue.serverTimestamp(),
      });

    logger.info('SOS dispatch processed', {
      alertId,
      emailRecipients: emails.size,
      phoneRecipients: phones.size,
      emailSentCount,
      smsSentCount,
      whatsappSentCount,
    });
  },
);
