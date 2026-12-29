import React, { useEffect, useState, useCallback } from 'react';
import {
  SafeAreaView,
  ImageBackground,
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

const BG_IMAGE = require('./assets/printshop-bg.jpg');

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

  function handlePreparePhone(phone) {
    const clean = String(phone || '').replace(/[\s-]/g, '');
    if (!clean) return;
    setCustomerPhone(clean);
    const socket = connectMobileSocket(baseUrl);
    if (socket.connected) {
      socket.emit('join:customer', clean);
    }
  }

  function handleOrderPlaced(order, goToTrack = false, directNotif = null) {
    const clean = String(order.customerPhone || '').replace(/[\s-]/g, '');
    setCustomerPhone(clean);
    if (directNotif) {
      setNotifications((prev) =>
        prev.some((n) => n.id === directNotif.id) ? prev : [directNotif, ...prev]
      );
      setLiveToast(directNotif);
      setTimeout(() => {
        setLiveToast((curr) => (curr?.id === directNotif.id ? null : curr));
      }, 5500);
      showLocalMobileNotification({
        title: directNotif.title,
        body: directNotif.message,
        data: { orderCode: directNotif.orderCode },
      });
    }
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
    <ImageBackground source={BG_IMAGE} style={styles.bgImage} resizeMode="cover">
      <SafeAreaView style={styles.safeArea}>
        <StatusBar style="light" />

        {/* Top App Bar */}
        <View style={styles.header}>
          <View>
            <Text style={styles.brandTitle}>🖨️ PrintMate Hub</Text>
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
                  { backgroundColor: serverOnline ? '#22C55E' : '#EF4444' },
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

        {/* CMYK Neon Accent Strip */}
        <View style={styles.cmykBar}>
          <View style={{ flex: 1, backgroundColor: '#0088EE' }} />
          <View style={{ flex: 1, backgroundColor: '#C9186A' }} />
          <View style={{ flex: 1, backgroundColor: '#D4AF00' }} />
        </View>

        {/* Live Floating In-App Toast */}
        {liveToast && (
          <TouchableOpacity
            style={[
              styles.toast,
              liveToast.type === 'order_ready' && {
                backgroundColor: 'rgba(5, 62, 43, 0.96)',
                borderColor: '#34D399',
              },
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
              onPreparePhone={handlePreparePhone}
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
                style={[styles.tabItem, active && styles.tabItemActive]}
                onPress={() => setActiveTab(tab.key)}
                testID={`mobile-tab-${tab.key}`}
              >
                <Text style={{ fontSize: 16 }}>{tab.icon}</Text>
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
                <View style={{ flexDirection: 'row', gap: 12 }}>
                  {unreadCount > 0 && (
                    <TouchableOpacity onPress={handleMarkAllRead}>
                      <Text style={{ color: '#38A8FF', fontWeight: '700', fontSize: 13 }}>
                        Mark Read
                      </Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity onPress={() => setNotifModalOpen(false)}>
                    <Text style={{ fontWeight: '800', fontSize: 14, color: '#F8FAFC' }}>
                      Close ✕
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
              <ScrollView style={{ maxHeight: 380 }}>
                {notifications.length === 0 ? (
                  <Text style={{ color: '#9FB3C8', padding: 20, textAlign: 'center' }}>
                    No notifications yet.
                  </Text>
                ) : (
                  notifications.map((n) => (
                    <View
                      key={n.id}
                      style={[
                        styles.notifRow,
                        !n.isRead && { backgroundColor: 'rgba(0, 102, 255, 0.22)' },
                      ]}
                    >
                      <Text style={{ fontWeight: '700', color: '#FFFFFF' }}>
                        {n.title}
                      </Text>
                      <Text style={{ fontSize: 13, color: '#CBD5E1', marginTop: 2 }}>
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
              <Text style={{ fontSize: 12, color: '#9FB3C8', marginVertical: 8 }}>
                • Android Studio Emulator uses http://10.0.2.2:4000{'\n'}
                • Physical phone uses your PC Wi-Fi IP (e.g. http://192.168.1.10:4000)
              </Text>
              <TextInput
                style={styles.urlInput}
                value={tempUrl}
                onChangeText={setTempUrl}
                placeholderTextColor="#647B96"
                autoCapitalize="none"
                autoCorrect={false}
              />
              <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
                <TouchableOpacity
                  style={styles.cancelModalBtn}
                  onPress={() => setSettingsOpen(false)}
                >
                  <Text style={{ fontWeight: '700', color: '#9FB3C8' }}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.saveModalBtn} onPress={saveServerUrl}>
                  <Text style={{ fontWeight: '700', color: '#FFFFFF' }}>Connect</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  bgImage: { flex: 1, backgroundColor: '#030711' },
  safeArea: {
    flex: 1,
    backgroundColor: 'rgba(3, 7, 17, 0.35)',
    paddingTop: Platform.OS === 'android' ? RNStatusBar.currentHeight || 24 : 0,
  },
  header: {
    backgroundColor: 'rgba(3, 8, 19, 0.86)',
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cmykBar: { flexDirection: 'row', height: 2.5 },
  brandTitle: { fontSize: 18, fontWeight: '800', color: '#FFFFFF' },
  serverPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  serverText: { fontSize: 11, color: '#9FB3C8', fontWeight: '600', maxWidth: 230 },
  bellBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(29, 140, 248, 0.35)',
    backgroundColor: 'rgba(7, 16, 36, 0.85)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: '#C9186A',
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
    backgroundColor: 'rgba(5, 11, 24, 0.96)',
    borderWidth: 1,
    borderColor: '#1D8CF8',
    padding: 12,
    borderRadius: 12,
  },
  toastTitle: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  toastBody: { color: '#CBD5E1', fontSize: 12, marginTop: 2 },
  body: { flex: 1 },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: 'rgba(3, 8, 19, 0.92)',
    borderTopWidth: 1,
    borderTopColor: 'rgba(29, 140, 248, 0.3)',
    paddingVertical: 8,
    paddingHorizontal: 6,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
    borderRadius: 10,
  },
  tabItemActive: {
    backgroundColor: 'rgba(0, 102, 255, 0.22)',
  },
  tabLabel: { fontSize: 11, fontWeight: '600', color: '#9FB3C8', marginTop: 2 },
  tabLabelActive: { color: '#60B9FF', fontWeight: '800' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 16, 0.72)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#050B18',
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(29, 140, 248, 0.4)',
    padding: 18,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(29, 140, 248, 0.25)',
  },
  modalTitle: { fontSize: 16, fontWeight: '800', color: '#FFFFFF' },
  notifRow: {
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(29, 140, 248, 0.16)',
    borderRadius: 8,
  },
  urlInput: {
    borderWidth: 1,
    borderColor: 'rgba(29, 140, 248, 0.4)',
    borderRadius: 10,
    padding: 10,
    fontSize: 14,
    color: '#FFFFFF',
    marginBottom: 12,
    backgroundColor: '#030814',
  },
  cancelModalBtn: { paddingVertical: 10, paddingHorizontal: 14 },
  saveModalBtn: {
    backgroundColor: '#0066FF',
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 9,
  },
});
