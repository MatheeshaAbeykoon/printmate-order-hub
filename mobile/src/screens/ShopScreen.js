import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Linking,
} from 'react-native';
import { fetchMobileOrders, patchMobileOrderStatus } from '../services/mobileApi';

const FILTERS = ['all', 'pending', 'printing', 'ready', 'completed'];

function buildShopWhatsAppUrl(phone, text) {
  const digits = String(phone || '').replace(/[^\d+]/g, '');
  let intl = digits.replace(/^\+/, '');
  if (/^0\d{9}$/.test(digits)) {
    intl = `94${digits.slice(1)}`;
  }
  return `https://wa.me/${intl}?text=${encodeURIComponent(text)}`;
}

export default function ShopScreen({ baseUrl, refreshTrigger }) {
  const [orders, setOrders] = useState([]);
  const [filter, setFilter] = useState('all');
  const [busyId, setBusyId] = useState(null);

  async function loadQueue() {
    try {
      const list = await fetchMobileOrders(baseUrl);
      setOrders(list);
    } catch {
      // ignore offline
    }
  }

  useEffect(() => {
    loadQueue();
  }, [baseUrl, refreshTrigger]);

  async function handleStatus(orderId, nextStatus) {
    setBusyId(orderId);
    try {
      await patchMobileOrderStatus(baseUrl, orderId, nextStatus);
      await loadQueue();
    } finally {
      setBusyId(null);
    }
  }

  const pendingCount = orders.filter((o) => o.status === 'pending').length;
  const readyCount = orders.filter((o) => o.status === 'ready').length;
  const revenue = orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((sum, o) => sum + o.totalPrice, 0);

  const visible =
    filter === 'all' ? orders : orders.filter((o) => o.status === filter);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.topRow}>
        <View>
          <Text style={styles.screenTitle}>Shop Owner Queue</Text>
          <Text style={styles.screenSubtitle}>
            Manage orders & send instant pickup alerts to customers.
          </Text>
        </View>
        <TouchableOpacity style={styles.refreshBtn} onPress={loadQueue}>
          <Text style={styles.refreshText}>Refresh</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.kpiRow}>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>Pending</Text>
          <Text style={styles.kpiValue}>{pendingCount}</Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>Ready</Text>
          <Text style={[styles.kpiValue, { color: '#4ADE80' }]}>{readyCount}</Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>Queue Total</Text>
          <Text style={[styles.kpiValue, { color: '#38A8FF' }]}>
            Rs.{revenue.toFixed(0)}
          </Text>
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginBottom: 12 }}
      >
        {FILTERS.map((f) => (
          <TouchableOpacity
            key={f}
            style={[styles.filterChip, filter === f && styles.filterChipActive]}
            onPress={() => setFilter(f)}
          >
            <Text
              style={[
                styles.filterChipText,
                filter === f && styles.filterChipTextActive,
              ]}
            >
              {f.toUpperCase()}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {visible.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>No print orders in this filter.</Text>
        </View>
      ) : (
        visible.map((order) => (
          <View
            key={order.id}
            style={[styles.orderCard, order.urgent && styles.urgentBorder]}
          >
            <View style={styles.headerRow}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Text style={styles.orderCode}>{order.orderCode}</Text>
                {order.urgent && (
                  <View style={styles.urgentBadge}>
                    <Text style={styles.urgentText}>URGENT</Text>
                  </View>
                )}
                <View style={styles.statusTag}>
                  <Text style={styles.statusTagText}>{order.statusLabel}</Text>
                </View>
              </View>
              <Text style={styles.amount}>Rs. {order.totalPrice.toFixed(2)}</Text>
            </View>

            <Text style={styles.docTitle}>{order.documentName}</Text>
            <Text style={styles.metaText}>
              Customer: {order.customerName} ({order.customerPhone})
            </Text>
            <Text style={styles.metaText}>
              {order.paperSize} • {order.colorMode.toUpperCase()} • {order.sided} •{' '}
              {order.pages}p × {order.copies}c • Binding: {order.binding}
            </Text>
            {Boolean(order.notes) && (
              <Text style={styles.noteBox}>Note: {order.notes}</Text>
            )}

            <View style={styles.actionRow}>
              {order.status === 'pending' && (
                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: 'rgba(0, 102, 255, 0.35)' }]}
                  disabled={busyId === order.id}
                  onPress={() => handleStatus(order.id, 'accepted')}
                >
                  <Text style={[styles.actionText, { color: '#8CD0FF' }]}>Accept</Text>
                </TouchableOpacity>
              )}

              {['pending', 'accepted'].includes(order.status) && (
                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: 'rgba(201, 24, 106, 0.35)' }]}
                  disabled={busyId === order.id}
                  onPress={() => handleStatus(order.id, 'printing')}
                >
                  <Text style={[styles.actionText, { color: '#FBCFE8' }]}>
                    Start Printing
                  </Text>
                </TouchableOpacity>
              )}

              {['pending', 'accepted', 'printing'].includes(order.status) && (
                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: '#059669' }]}
                  disabled={busyId === order.id}
                  onPress={() => handleStatus(order.id, 'ready')}
                >
                  <Text style={[styles.actionText, { color: '#FFFFFF' }]}>
                    Mark Ready (Notify)
                  </Text>
                </TouchableOpacity>
              )}

              {order.status === 'ready' && (
                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: '#1E293B' }]}
                  disabled={busyId === order.id}
                  onPress={() => handleStatus(order.id, 'completed')}
                >
                  <Text style={[styles.actionText, { color: '#FFFFFF' }]}>
                    Complete Pickup
                  </Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: 'rgba(13, 148, 136, 0.45)' }]}
                onPress={() =>
                  Linking.openURL(
                    buildShopWhatsAppUrl(
                      order.customerPhone,
                      order.status === 'ready'
                        ? `Hello ${order.customerName}! Your printout order ${order.orderCode} ("${order.documentName}") is READY FOR PICKUP at PrintMate Shop. Total: Rs. ${order.totalPrice.toFixed(2)}.`
                        : `Hello ${order.customerName}, your PrintMate order ${order.orderCode} status is now: ${order.statusLabel}.`
                    )
                  )
                }
              >
                <Text style={[styles.actionText, { color: '#99F6E4' }]}>
                  WhatsApp
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, paddingBottom: 32 },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  screenTitle: { fontSize: 22, fontWeight: '800', color: '#FFFFFF' },
  screenSubtitle: { fontSize: 12, color: '#CBD5E1', marginTop: 2 },
  refreshBtn: {
    backgroundColor: 'rgba(7, 16, 36, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(29, 140, 248, 0.35)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  refreshText: { fontSize: 12, fontWeight: '700', color: '#7CC4FF' },
  kpiRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  kpiCard: {
    flex: 1,
    backgroundColor: 'rgba(5, 11, 24, 0.82)',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(29, 140, 248, 0.28)',
  },
  kpiLabel: { fontSize: 11, color: '#9FB3C8', fontWeight: '600' },
  kpiValue: { fontSize: 18, fontWeight: '800', color: '#FFFFFF', marginTop: 3 },
  filterChip: {
    backgroundColor: 'rgba(5, 11, 24, 0.8)',
    borderWidth: 1,
    borderColor: 'rgba(29, 140, 248, 0.28)',
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    marginRight: 7,
  },
  filterChipActive: { backgroundColor: '#0066FF', borderColor: '#60B9FF' },
  filterChipText: { fontSize: 11, fontWeight: '700', color: '#9FB3C8' },
  filterChipTextActive: { color: '#FFFFFF' },
  emptyCard: {
    backgroundColor: 'rgba(5, 11, 24, 0.8)',
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(29, 140, 248, 0.28)',
  },
  emptyText: { color: '#9FB3C8', fontSize: 13 },
  orderCard: {
    backgroundColor: 'rgba(5, 11, 24, 0.82)',
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(29, 140, 248, 0.3)',
  },
  urgentBorder: { borderLeftWidth: 4, borderLeftColor: '#C9186A' },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  orderCode: { fontSize: 15, fontWeight: '800', color: '#FFFFFF' },
  urgentBadge: {
    backgroundColor: '#C9186A',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
  },
  urgentText: { color: '#FFFFFF', fontSize: 9, fontWeight: '800' },
  statusTag: {
    backgroundColor: 'rgba(29, 140, 248, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  statusTagText: { fontSize: 10, fontWeight: '700', color: '#8CD0FF' },
  amount: { fontSize: 15, fontWeight: '800', color: '#38A8FF' },
  docTitle: { fontSize: 14, fontWeight: '700', color: '#FFFFFF', marginTop: 6 },
  metaText: { fontSize: 12, color: '#CBD5E1', marginTop: 2 },
  noteBox: {
    marginTop: 6,
    backgroundColor: 'rgba(3, 8, 20, 0.85)',
    padding: 7,
    borderRadius: 7,
    fontSize: 12,
    color: '#E2E8F0',
  },
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  actionBtn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  actionText: { fontSize: 12, fontWeight: '700' },
});
