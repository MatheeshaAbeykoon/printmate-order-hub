import React, { useEffect, useState, useCallback } from 'react';
import {
  SafeAreaView,
  View,
  Text,
  TouchableOpacity,
  Modal,
  TextInput,
  ScrollView,
  StyleSheet,
  Platform,
  StatusBar as RNStatusBar,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import Constants from 'expo-constants';

import OrderScreen from './src/screens/OrderScreen';
import TrackScreen from './src/screens/TrackScreen';
import PricesScreen from './src/screens/PricesScreen';
import ShopScreen from './src/screens/ShopScreen';
import { resolveDefaultBackendUrl } from './src/utils/mobilePricing';
import {
  checkBackendHealth,
  fetchMobileNotifications,
  markAllMobileNotificationsRead,
} from './src/services/mobileApi';
import {
  connectMobileSocket,
  setupMobilePushNotifications,
  showLocalMobileNotification,
} from './src/services/mobileNotifications';

function detectInitialBackendUrl() {
  const hostUri =
    Constants.expoConfig?.hostUri ||
    Constants.manifest2?.extra?.expoGo?.debuggerHost ||
    '';
  return resolveDefaultBackendUrl({ hostUri, platform: Platform.OS, port: 4000 });
}

export default function App() {
  const [activeTab, setActiveTab] = useState('order');
  const [baseUrl, setBaseUrl] = useState(detectInitialBackendUrl);
  const [tempUrl, setTempUrl] = useState(baseUrl);
  const [serverOnline, setServerOnline] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [customerPhone, setCustomerPhone] = useState('');
  const [notifications, setNotifications] = useState([]);
  const [notifModalOpen, setNotifModalOpen] = useState(false);
  const [liveToast, setLiveToast] = useState(null);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const currentRole = activeTab === 'shop' ? 'shop' : 'customer';
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  useEffect(() => {
    let active = true;
    checkBackendHealth(baseUrl).then((ok) => {
      if (active) setServerOnline(ok);
    });
    return () => {
      active = false;
    };
  }, [baseUrl, refreshTrigger]);

  useEffect(() => {
    setupMobilePushNotifications(baseUrl, {
      role: currentRole,
      phone: customerPhone,
    });
  }, [baseUrl, currentRole, customerPhone]);

  const loadNotifications = useCallback(async () => {
    try {
      if (currentRole === 'shop') {
        const list = await fetchMobileNotifications(baseUrl, { role: 'shop' });
        setNotifications(list);
      } else if (customerPhone) {
        const list = await fetchMobileNotifications(baseUrl, {
          role: 'customer',
          phone: customerPhone,
        });
        setNotifications(list);
      } else {
        setNotifications([]);
      }
    } catch {
      // ignore offline
    }
  }, [baseUrl, currentRole, customerPhone]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    const socket = connectMobileSocket(baseUrl);

    function joinRooms() {
      setServerOnline(true);
      if (currentRole === 'shop') {
        socket.emit('join:shop');
      } else if (customerPhone) {
        socket.emit('join:customer', customerPhone);
      }
    }

    if (socket.connected) joinRooms();
    socket.on('connect', joinRooms);
    socket.on('disconnect', () => setServerOnline(false));

    function handleNotification({ notification }) {
      const cleanPhone = customerPhone.replace(/[\s-]/g, '');
      const forShop =
        currentRole === 'shop' && notification.recipientRole === 'shop';
      const forCustomer =
        currentRole === 'customer' &&
        notification.recipientRole === 'customer' &&
        notification.recipientPhone === cleanPhone;

      if (!forShop && !forCustomer) return;

      setNotifications((prev) => {
        if (prev.some((n) => n.id === notification.id)) return prev;
        return [notification, ...prev];
      });

      setLiveToast(notification);
      setTimeout(() => {
        setLiveToast((curr) => (curr?.id === notification.id ? null : curr));
      }, 5500);

      showLocalMobileNotification({
        title: notification.title,
        body: notification.message,
        data: { orderCode: notification.orderCode },
      });

      setRefreshTrigger((n) => n + 1);
    }

    function handleOrderUpdate() {
      setRefreshTrigger((n) => n + 1);
    }

    socket.on('notification:new', handleNotification);
    socket.on('orders:updated', handleOrderUpdate);

    return () => {
      socket.off('connect', joinRooms);
      socket.off('notification:new', handleNotification);
      socket.off('orders:updated', handleOrderUpdate);
    };
  }, [baseUrl, currentRole, customerPhone]);

  function handleOrderPlaced(order, goToTrack = false) {
    const clean = String(order.customerPhone || '').replace(/[\s-]/g, '');
    setCustomerPhone(clean);
    setRefreshTrigger((n) => n + 1);
    if (goToTrack) {
      setActiveTab('track');
    }
  }

  async function handleMarkAllRead() {
    await markAllMobileNotificationsRead(baseUrl, {
      role: currentRole,
      phone: customerPhone,
    });
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  }

  function saveServerUrl() {
    setBaseUrl(tempUrl.trim());
    setSettingsOpen(false);
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />

      {/* Top App Bar */}
      <View style={styles.header}>
        <View>
          <Text style={styles.brandTitle}>🖨️ PrintMate</Text>
          <TouchableOpacity
            style={styles.serverPill}
            onPress={() => {
              setTempUrl(baseUrl);
              setSettingsOpen(true);
            }}
          >
            <View
              style={[
                styles.dot,
                { backgroundColor: serverOnline ? '#10B981' : '#EF4444' },
              ]}
            />
            <Text style={styles.serverText} numberOfLines={1}>
              {serverOnline ? 'Connected' : 'Tap to set IP'} •{' '}
              {baseUrl.replace(/^https?:\/\//, '')}
            </Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={styles.bellBtn}
          onPress={() => setNotifModalOpen(true)}
          testID="mobile-bell-btn"
        >
          <Text style={{ fontSize: 18 }}>🔔</Text>
          {unreadCount > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{unreadCount}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* Live Floating In-App Toast */}
      {liveToast && (
        <TouchableOpacity
          style={[
            styles.toast,
            liveToast.type === 'order_ready' && { backgroundColor: '#065F46' },
          ]}
          onPress={() => setLiveToast(null)}
        >
          <Text style={styles.toastTitle}>{liveToast.title}</Text>
          <Text style={styles.toastBody}>{liveToast.message}</Text>
        </TouchableOpacity>
      )}

      {/* Main Content */}
      <View style={styles.body}>
        {activeTab === 'order' && (
          <OrderScreen
            baseUrl={baseUrl}
            defaultPhone={customerPhone}
            onOrderPlaced={handleOrderPlaced}
          />
        )}
        {activeTab === 'track' && (
          <TrackScreen
            baseUrl={baseUrl}
            activePhone={customerPhone}
            onPhoneChange={setCustomerPhone}
            refreshTrigger={refreshTrigger}
          />
        )}
        {activeTab === 'prices' && <PricesScreen />}
        {activeTab === 'shop' && (
          <ShopScreen baseUrl={baseUrl} refreshTrigger={refreshTrigger} />
        )}
      </View>

      {/* Bottom Tab Bar */}
      <View style={styles.tabBar}>
        {[
          { key: 'order', icon: '➕', label: 'New Order' },
          { key: 'track', icon: '📍', label: 'Track' },
          { key: 'prices', icon: '🏷️', label: 'Prices' },
          { key: 'shop', icon: '🏪', label: 'Shop Queue' },
        ].map((tab) => {
          const active = activeTab === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              style={styles.tabItem}
              onPress={() => setActiveTab(tab.key)}
              testID={`mobile-tab-${tab.key}`}
            >
              <Text style={{ fontSize: 17 }}>{tab.icon}</Text>
              <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Notifications Drawer Modal */}
      <Modal visible={notifModalOpen} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                Notifications ({notifications.length})
              </Text>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                {unreadCount > 0 && (
                  <TouchableOpacity onPress={handleMarkAllRead}>
                    <Text style={{ color: '#2563EB', fontWeight: '700', fontSize: 13 }}>
                      Mark Read
                    </Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity onPress={() => setNotifModalOpen(false)}>
                  <Text style={{ fontWeight: '800', fontSize: 14 }}>Close ✕</Text>
                </TouchableOpacity>
              </View>
            </View>
            <ScrollView style={{ maxHeight: 380 }}>
              {notifications.length === 0 ? (
                <Text style={{ color: '#64748B', padding: 20, textAlign: 'center' }}>
                  No notifications yet.
                </Text>
              ) : (
                notifications.map((n) => (
                  <View
                    key={n.id}
                    style={[
                      styles.notifRow,
                      !n.isRead && { backgroundColor: '#EFF6FF' },
                    ]}
                  >
                    <Text style={{ fontWeight: '700', color: '#0F172A' }}>
                      {n.title}
                    </Text>
                    <Text style={{ fontSize: 13, color: '#334155', marginTop: 2 }}>
                      {n.message}
                    </Text>
                  </View>
                ))
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Server IP Settings Modal */}
      <Modal visible={settingsOpen} animationType="fade" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>PrintMate Backend Server URL</Text>
            <Text style={{ fontSize: 12, color: '#64748B', marginVertical: 8 }}>
              When testing on a real phone via Expo Go, enter your PC&apos;s Wi-Fi IP
              address printed by the server (e.g. http://192.168.1.10:4000).
            </Text>
            <TextInput
              style={styles.urlInput}
              value={tempUrl}
              onChangeText={setTempUrl}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
              <TouchableOpacity
                style={styles.cancelModalBtn}
                onPress={() => setSettingsOpen(false)}
              >
                <Text style={{ fontWeight: '700', color: '#475569' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveModalBtn} onPress={saveServerUrl}>
                <Text style={{ fontWeight: '700', color: '#FFFFFF' }}>Connect</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F4F6FB',
    paddingTop: Platform.OS === 'android' ? RNStatusBar.currentHeight || 24 : 0,
  },
  header: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  brandTitle: { fontSize: 18, fontWeight: '800', color: '#0F172A' },
  serverPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  serverText: { fontSize: 11, color: '#64748B', fontWeight: '600', maxWidth: 230 },
  bellBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: '#DC2626',
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badgeText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
  toast: {
    margin: 12,
    marginBottom: 0,
    backgroundColor: '#0F172A',
    padding: 12,
    borderRadius: 12,
  },
  toastTitle: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  toastBody: { color: '#E2E8F0', fontSize: 12, marginTop: 2 },
  body: { flex: 1 },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingVertical: 8,
  },
  tabItem: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  tabLabel: { fontSize: 11, fontWeight: '600', color: '#64748B', marginTop: 2 },
  tabLabelActive: { color: '#2563EB', fontWeight: '800' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    padding: 18,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  modalTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  notifRow: {
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    borderRadius: 8,
  },
  urlInput: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    padding: 10,
    fontSize: 14,
    marginBottom: 12,
    backgroundColor: '#F8FAFC',
  },
  cancelModalBtn: { paddingVertical: 10, paddingHorizontal: 14 },
  saveModalBtn: {
    backgroundColor: '#2563EB',
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 9,
  },
});
