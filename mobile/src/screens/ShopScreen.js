import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { fetchMobileOrders, patchMobileOrderStatus } from '../services/mobileApi';

const FILTERS = ['all', 'pending', 'printing', 'ready', 'completed'];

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
          <Text style={[styles.kpiValue, { color: '#059669' }]}>{readyCount}</Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>Queue Total</Text>
          <Text style={[styles.kpiValue, { color: '#1D4ED8' }]}>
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
                  style={[styles.actionBtn, { backgroundColor: '#DBEAFE' }]}
                  disabled={busyId === order.id}
                  onPress={() => handleStatus(order.id, 'accepted')}
                >
                  <Text style={[styles.actionText, { color: '#1D4ED8' }]}>Accept</Text>
                </TouchableOpacity>
              )}

              {['pending', 'accepted'].includes(order.status) && (
                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: '#EDE9FE' }]}
                  disabled={busyId === order.id}
                  onPress={() => handleStatus(order.id, 'printing')}
                >
                  <Text style={[styles.actionText, { color: '#6D28D9' }]}>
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
                  style={[styles.actionBtn, { backgroundColor: '#0F172A' }]}
                  disabled={busyId === order.id}
                  onPress={() => handleStatus(order.id, 'completed')}
                >
                  <Text style={[styles.actionText, { color: '#FFFFFF' }]}>
                    Complete Pickup
                  </Text>
                </TouchableOpacity>
              )}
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
  screenTitle: { fontSize: 22, fontWeight: '800', color: '#0F172A' },
  screenSubtitle: { fontSize: 12, color: '#64748B', marginTop: 2 },
  refreshBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  refreshText: { fontSize: 12, fontWeight: '700', color: '#0F172A' },
  kpiRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  kpiCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  kpiLabel: { fontSize: 11, color: '#64748B', fontWeight: '600' },
  kpiValue: { fontSize: 18, fontWeight: '800', color: '#0F172A', marginTop: 3 },
  filterChip: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    marginRight: 7,
  },
  filterChipActive: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  filterChipText: { fontSize: 11, fontWeight: '700', color: '#64748B' },
  filterChipTextActive: { color: '#FFFFFF' },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emptyText: { color: '#64748B', fontSize: 13 },
  orderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  urgentBorder: { borderLeftWidth: 4, borderLeftColor: '#DC2626' },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  orderCode: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  urgentBadge: {
    backgroundColor: '#DC2626',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
  },
  urgentText: { color: '#FFFFFF', fontSize: 9, fontWeight: '800' },
  statusTag: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  statusTagText: { fontSize: 10, fontWeight: '700', color: '#334155' },
  amount: { fontSize: 15, fontWeight: '800', color: '#1D4ED8' },
  docTitle: { fontSize: 14, fontWeight: '700', color: '#0F172A', marginTop: 6 },
  metaText: { fontSize: 12, color: '#64748B', marginTop: 2 },
  noteBox: {
    marginTop: 6,
    backgroundColor: '#F8FAFC',
    padding: 7,
    borderRadius: 7,
    fontSize: 12,
    color: '#334155',
  },
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  actionBtn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  actionText: { fontSize: 12, fontWeight: '700' },
});
