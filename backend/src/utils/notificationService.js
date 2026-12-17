const Notification = require('../models/Notification');

/**
 * Persists an in-app notification and emits a real-time Socket.IO event if available.
 */
async function createNotification(app, { recipient, title, message, type = 'system', link = '' }) {
  if (!recipient) return null;
  const notification = await Notification.create({
    recipient,
    title,
    message,
    type,
    link,
  });

  const io = app && app.get ? app.get('io') : null;
  if (io) {
    io.to(recipient.toString()).emit('notification', notification);
  }
  return notification;
}

module.exports = { createNotification };
