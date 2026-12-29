import React, { useEffect, useState, useCallback } from 'react';
import Navbar from './components/Navbar.jsx';
import OrderForm from './components/OrderForm.jsx';
import CustomerTracker from './components/CustomerTracker.jsx';
import ShopDashboard from './components/ShopDashboard.jsx';
import PriceCatalog from './components/PriceCatalog.jsx';
import {
  fetchNotifications,
  markAllNotificationsRead,
} from './services/api.js';
import {
  getSocket,
  playNotificationChime,
  enableBrowserPushNotifications,
  triggerBrowserNotification,
} from './services/notifications.js';

function getInitialTab() {
  const params = new URLSearchParams(window.location.search);
  const view = params.get('view');
  if (['order', 'track', 'prices', 'shop'].includes(view)) return view;
  return 'order';
}

export default function App() {
  const [activeTab, setActiveTab] = useState(getInitialTab);
  const [customerPhone, setCustomerPhone] = useState(
    () => localStorage.getItem('printmate_phone') || ''
  );
  const [notifications, setNotifications] = useState([]);
  const [toasts, setToasts] = useState([]);
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [pushStatus, setPushStatus] = useState(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'default'
  );

  const currentRole = activeTab === 'shop' ? 'shop' : 'customer';

  const pushIncomingNotification = useCallback((notification) => {
    if (!notification) return;

    setNotifications((prev) => {
      if (prev.some((n) => n.id === notification.id)) return prev;
      return [notification, ...prev];
    });

    setToasts((prev) => {
      if (prev.some((t) => t.id === notification.id)) return prev;
      const toastId = `${notification.id}-${Date.now()}`;
      setTimeout(() => {
        setToasts((curr) => curr.filter((t) => t.toastId !== toastId));
      }, 6500);
      return [...prev, { ...notification, toastId }];
    });

    playNotificationChime(notification.type === 'order_ready');
    triggerBrowserNotification({
      title: notification.title,
      body: notification.message,
      tag: notification.orderCode,
    });
  }, []);
  const loadNotifications = useCallback(async () => {
    try {
      if (currentRole === 'shop') {
        const list = await fetchNotifications({ role: 'shop' });
        setNotifications(list);
      } else if (customerPhone) {
        const list = await fetchNotifications({
          role: 'customer',
          phone: customerPhone,
        });
        setNotifications(list);
      } else {
        setNotifications([]);
      }
    } catch {
      // ignore offline transient
    }
  }, [currentRole, customerPhone]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    const socket = getSocket();

    function syncRooms() {
      if (currentRole === 'shop') {
        socket.emit('join:shop');
      } else if (customerPhone) {
        socket.emit('join:customer', customerPhone);
      }
    }

    syncRooms();
    socket.on('connect', syncRooms);

    function handleNewNotification({ notification }) {
      const matchesShop =
        currentRole === 'shop' && notification.recipientRole === 'shop';
      const matchesCustomer =
        currentRole === 'customer' &&
        notification.recipientRole === 'customer' &&
        notification.recipientPhone === customerPhone.replace(/[\s-]/g, '');

      if (!matchesShop && !matchesCustomer) return;

      pushIncomingNotification(notification);
      setRefreshTrigger((n) => n + 1);
    }

    function handleOrderUpdated() {
      setRefreshTrigger((n) => n + 1);
    }

    socket.on('notification:new', handleNewNotification);
    socket.on('orders:updated', handleOrderUpdated);

    return () => {
      socket.off('connect', syncRooms);
      socket.off('notification:new', handleNewNotification);
      socket.off('orders:updated', handleOrderUpdated);
    };
  }, [currentRole, customerPhone, pushIncomingNotification]);

  function handlePhoneUpdate(phone) {
    const clean = String(phone || '').replace(/[\s-]/g, '').trim();
    setCustomerPhone(clean);
    if (clean) {
      localStorage.setItem('printmate_phone', clean);
      return new Promise((resolve) => {
        const socket = getSocket();
        if (socket.connected) {
          socket.emit('join:customer', clean, () => resolve());
          setTimeout(resolve, 120);
        } else {
          resolve();
        }
      });
    }
    return Promise.resolve();
  }

  function handleOrderCreated(order, jumpToTracker = false, directNotification = null) {
    handlePhoneUpdate(order.customerPhone);
    if (directNotification) {
      pushIncomingNotification(directNotification);
    }
    setRefreshTrigger((n) => n + 1);
    if (jumpToTracker) {
      setActiveTab('track');
    }
  }

  async function handleMarkAllRead() {
    await markAllNotificationsRead({
      role: currentRole,
      phone: customerPhone,
    });
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  }

  async function handleEnablePush() {
    const res = await enableBrowserPushNotifications({
      role: currentRole,
      phone: customerPhone,
    });
    setPushStatus(res.permission);
  }

  return (
    <div>
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        notifications={notifications}
        onMarkAllRead={handleMarkAllRead}
        pushStatus={pushStatus}
        onEnablePush={handleEnablePush}
      />

      <main className="main-container">
        {activeTab === 'order' && (
          <OrderForm
            onPreparePhone={handlePhoneUpdate}
            onOrderCreated={handleOrderCreated}
          />
        )}
        {activeTab === 'track' && (
          <CustomerTracker
            activePhone={customerPhone}
            onPhoneChange={handlePhoneUpdate}
            refreshTrigger={refreshTrigger}
          />
        )}
        {activeTab === 'prices' && <PriceCatalog />}
        {activeTab === 'shop' && (
          <ShopDashboard refreshTrigger={refreshTrigger} />
        )}
      </main>

      <div className="toast-stack" aria-live="polite">
        {toasts.map((t) => (
          <div
            key={t.toastId}
            data-testid="live-toast"
            className={`toast ${t.type === 'order_ready' ? 'ready' : ''} ${t.type === 'urgent_order' ? 'urgent' : ''}`}
          >
            <div style={{ fontWeight: 700, fontSize: '0.9rem', marginBottom: '0.2rem' }}>
              {t.title}
            </div>
            <div style={{ fontSize: '0.83rem', opacity: 0.92 }}>{t.message}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
