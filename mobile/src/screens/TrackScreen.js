import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { fetchMobileOrders } from '../services/mobileApi';

const STEPS = ['pending', 'accepted', 'printing', 'ready'];

function getStepIndex(status) {
  if (status === 'completed') return 4;
  return STEPS.indexOf(status);
}

export default function TrackScreen({
  baseUrl,
  activePhone,
  onPhoneChange,
  refreshTrigger,
}) {
  const [query, setQuery] = useState(activePhone || '');
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);

  async function searchOrders(target) {
    const clean = String(target || '').trim();
    if (!clean) return;
    setLoading(true);
    try {
      const isCode = /^PM-\d+$/i.test(clean);
      const list = await fetchMobileOrders(
        baseUrl,
        isCode ? { orderCode: clean } : { phone: clean }
      );
      setOrders(list);
      if (!isCode) {
        onPhoneChange(clean);
      } else if (list[0]?.customerPhone) {
        onPhoneChange(list[0].customerPhone);
      }
    } catch {
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (activePhone) {
      setQuery(activePhone);
      searchOrders(activePhone);
    }
  }, [activePhone, refreshTrigger, baseUrl]);

  const readyOrders = orders.filter((o) => o.status === 'ready');

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.screenTitle}>Track My Order</Text>
      <Text style={styles.screenSubtitle}>
        Live status updates automatically when the print shop finishes your work.
      </Text>

      <View style={styles.searchBox}>
        <TextInput
          style={styles.searchInput}
          placeholder="Phone (0771234567) or PM-1001"
          placeholderTextColor="#647B96"
          value={query}
          onChangeText={setQuery}
          testID="mobile-track-input"
        />
        <TouchableOpacity
          style={styles.searchBtn}
          onPress={() => searchOrders(query)}
          testID="mobile-track-btn"
        >
          <Text style={styles.searchBtnText}>Track</Text>
        </TouchableOpacity>
      </View>

      {readyOrders.length > 0 && (
        <View style={styles.readyBanner} testID="mobile-ready-banner">
          <Text style={styles.readyTitle}>✅ Your Printout is Ready for Pickup!</Text>
          <Text style={styles.readySub}>
            Order {readyOrders.map((o) => o.orderCode).join(', ')} is finished at the shop counter.
          </Text>
        </View>
      )}

      {loading ? (
        <ActivityIndicator size="large" color="#38A8FF" style={{ marginTop: 28 }} />
      ) : orders.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>
            Enter your mobile number or order code above to view live printing progress.
          </Text>
        </View>
      ) : (
        orders.map((order) => {
          const stepIdx = getStepIndex(order.status);
          return (
            <View key={order.id} style={styles.orderCard}>
              <View style={styles.cardHeader}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Text style={styles.orderCode}>{order.orderCode}</Text>
                  {order.urgent && (
                    <View style={styles.urgentTag}>
                      <Text style={styles.urgentTagText}>URGENT</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.priceText}>Rs. {order.totalPrice.toFixed(2)}</Text>
              </View>

              <Text style={styles.docName}>{order.documentName}</Text>
              <Text style={styles.specsText}>
                {order.paperSize} • {order.colorMode.toUpperCase()} • {order.sided}-sided •{' '}
                {order.pages}p × {order.copies} copies
              </Text>

              <View style={styles.statusChip}>
                <Text style={styles.statusChipText}>Status: {order.statusLabel}</Text>
              </View>

              {order.status !== 'cancelled' && (
                <View style={styles.stepperRow}>
                  {['Placed', 'Accepted', 'Printing', 'Ready'].map((label, idx) => {
                    const active = stepIdx >= idx;
                    const isReadyDone = idx === 3 && stepIdx >= 3;
                    return (
                      <View
                        key={label}
                        style={[
                          styles.stepPill,
                          active && styles.stepPillDone,
                          isReadyDone && styles.stepPillReady,
                        ]}
                      >
                        <Text
                          style={[
                            styles.stepPillText,
                            active && styles.stepPillTextDone,
                            isReadyDone && { color: '#6EE7B7' },
                          ]}
                        >
                          {idx + 1}. {label}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              )}
            </View>
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, paddingBottom: 32 },
  screenTitle: { fontSize: 22, fontWeight: '800', color: '#FFFFFF' },
  screenSubtitle: { fontSize: 13, color: '#CBD5E1', marginTop: 3, marginBottom: 14 },
  searchBox: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  searchInput: {
    flex: 1,
    backgroundColor: 'rgba(5, 11, 24, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(29, 140, 248, 0.35)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#FFFFFF',
    fontSize: 14,
  },
  searchBtn: {
    backgroundColor: '#0066FF',
    paddingHorizontal: 18,
    borderRadius: 10,
    justifyContent: 'center',
  },
  searchBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  readyBanner: {
    backgroundColor: 'rgba(5, 62, 43, 0.88)',
    borderWidth: 1.5,
    borderColor: '#34D399',
    borderRadius: 12,
    padding: 14,
    marginBottom: 14,
  },
  readyTitle: { color: '#ECFDF5', fontWeight: '800', fontSize: 15 },
  readySub: { color: '#A7F3D0', fontSize: 13, marginTop: 4 },
  emptyCard: {
    backgroundColor: 'rgba(5, 11, 24, 0.78)',
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(29, 140, 248, 0.28)',
  },
  emptyText: { color: '#9FB3C8', textAlign: 'center', fontSize: 13 },
  orderCard: {
    backgroundColor: 'rgba(5, 11, 24, 0.82)',
    borderRadius: 14,
    padding: 15,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(29, 140, 248, 0.3)',
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  orderCode: { fontSize: 16, fontWeight: '800', color: '#FFFFFF' },
  urgentTag: {
    backgroundColor: '#C9186A',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
  },
  urgentTagText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
  priceText: { fontSize: 16, fontWeight: '800', color: '#38A8FF' },
  docName: { fontSize: 14, fontWeight: '700', color: '#F1F5F9', marginTop: 6 },
  specsText: { fontSize: 12, color: '#9FB3C8', marginTop: 2 },
  statusChip: {
    marginTop: 10,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(0, 102, 255, 0.24)',
    borderWidth: 1,
    borderColor: 'rgba(56, 168, 255, 0.45)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusChipText: { color: '#7CC4FF', fontSize: 12, fontWeight: '700' },
  stepperRow: { flexDirection: 'row', gap: 5, marginTop: 12 },
  stepPill: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: 'rgba(3, 8, 20, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(29, 140, 248, 0.2)',
    alignItems: 'center',
  },
  stepPillDone: { backgroundColor: 'rgba(0, 102, 255, 0.3)', borderColor: '#38A8FF' },
  stepPillReady: { backgroundColor: 'rgba(5, 150, 105, 0.35)', borderColor: '#34D399' },
  stepPillText: { fontSize: 10, fontWeight: '700', color: '#9FB3C8' },
  stepPillTextDone: { color: '#8CD0FF' },
});
