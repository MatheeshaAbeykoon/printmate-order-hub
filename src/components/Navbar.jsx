import React, { useState } from 'react';
import {
  Printer,
  Bell,
  BellRing,
  FilePlus2,
  Search,
  Tag,
  LayoutDashboard,
  CheckCheck,
} from 'lucide-react';

export default function Navbar({
  activeTab,
  setActiveTab,
  notifications,
  onMarkAllRead,
  pushStatus,
  onEnablePush,
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <div
          className="brand"
          onClick={() => setActiveTab('order')}
          role="button"
          tabIndex={0}
        >
          <div className="brand-icon">
            <Printer size={20} />
          </div>
          <div>
            PrintMate Hub
            <span className="brand-sub">Smart Printout & Live Queue</span>
          </div>
        </div>

        <nav className="nav-tabs" aria-label="Main navigation">
          <button
            type="button"
            data-testid="nav-order"
            className={`nav-tab ${activeTab === 'order' ? 'active' : ''}`}
            onClick={() => setActiveTab('order')}
          >
            <FilePlus2 size={16} />
            New Order
          </button>
          <button
            type="button"
            data-testid="nav-track"
            className={`nav-tab ${activeTab === 'track' ? 'active' : ''}`}
            onClick={() => setActiveTab('track')}
          >
            <Search size={16} />
            Track Order
          </button>
          <button
            type="button"
            data-testid="nav-prices"
            className={`nav-tab ${activeTab === 'prices' ? 'active' : ''}`}
            onClick={() => setActiveTab('prices')}
          >
            <Tag size={16} />
            Prices
          </button>
          <button
            type="button"
            data-testid="nav-shop"
            className={`nav-tab ${activeTab === 'shop' ? 'active' : ''}`}
            onClick={() => setActiveTab('shop')}
          >
            <LayoutDashboard size={16} />
            Shop Dashboard
          </button>
        </nav>

        <div className="nav-actions">
          <button
            type="button"
            data-testid="enable-push-btn"
            className={`push-btn ${pushStatus === 'granted' ? 'enabled' : ''}`}
            onClick={onEnablePush}
          >
            <BellRing size={15} />
            {pushStatus === 'granted'
              ? 'Push Alerts On'
              : pushStatus === 'denied'
                ? 'Push Blocked'
                : 'Enable Push'}
          </button>

          <button
            type="button"
            data-testid="notification-bell"
            className="bell-btn"
            aria-label="Notifications"
            onClick={() => setDrawerOpen((prev) => !prev)}
          >
            <Bell size={18} />
            {unreadCount > 0 && (
              <span className="unread-badge" data-testid="unread-count">
                {unreadCount}
              </span>
            )}
          </button>

          {drawerOpen && (
            <div className="notif-drawer" data-testid="notification-drawer">
              <div className="notif-header">
                <strong style={{ fontSize: '0.9rem' }}>
                  Live Notifications ({notifications.length})
                </strong>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ padding: '0.28rem 0.6rem', fontSize: '0.75rem' }}
                    onClick={onMarkAllRead}
                    data-testid="mark-all-read-btn"
                  >
                    <CheckCheck size={14} />
                    Mark read
                  </button>
                )}
              </div>
              <div className="notif-list">
                {notifications.length === 0 ? (
                  <div
                    style={{
                      padding: '1.5rem 1rem',
                      textAlign: 'center',
                      color: '#64748b',
                      fontSize: '0.86rem',
                    }}
                  >
                    No notifications yet.
                  </div>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      className={`notif-item ${!n.isRead ? 'unread' : ''}`}
                      data-testid="notification-item"
                    >
                      <div className="notif-item-title">{n.title}</div>
                      <div>{n.message}</div>
                      <div className="notif-item-time">
                        {new Date(n.createdAt).toLocaleTimeString()}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
