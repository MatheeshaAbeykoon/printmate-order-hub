import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { MOBILE_PRICING_CATALOG } from '../utils/mobilePricing';

export default function PricesScreen() {
  const sizes = Object.keys(MOBILE_PRICING_CATALOG.perPageRates);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.screenTitle}>Print Shop Price List</Text>
      <Text style={styles.screenSubtitle}>
        Transparent per-page LKR rates, binding add-ons, and automatic bulk discounts.
      </Text>

      {sizes.map((size) => {
        const rates = MOBILE_PRICING_CATALOG.perPageRates[size];
        return (
          <View key={size} style={styles.card}>
            <Text style={styles.cardTitle}>{size} Paper Rates (Per Page)</Text>
            <View style={styles.rateRow}>
              <Text style={styles.rateLabel}>Black & White (Single-Sided)</Text>
              <Text style={styles.rateVal}>Rs. {rates.bw.single.toFixed(2)}</Text>
            </View>
            <View style={styles.rateRow}>
              <Text style={styles.rateLabel}>Black & White (Double-Sided)</Text>
              <Text style={styles.rateVal}>Rs. {rates.bw.double.toFixed(2)}</Text>
            </View>
            <View style={styles.rateRow}>
              <Text style={styles.rateLabel}>Full Color (Single-Sided)</Text>
              <Text style={styles.rateVal}>Rs. {rates.color.single.toFixed(2)}</Text>
            </View>
            <View style={styles.rateRow}>
              <Text style={styles.rateLabel}>Full Color (Double-Sided)</Text>
              <Text style={styles.rateVal}>Rs. {rates.color.double.toFixed(2)}</Text>
            </View>
          </View>
        );
      })}

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Binding & Finishing Add-Ons</Text>
        <View style={styles.rateRow}>
          <Text style={styles.rateLabel}>Corner Staple</Text>
          <Text style={styles.rateVal}>Rs. 10.00 / copy</Text>
        </View>
        <View style={styles.rateRow}>
          <Text style={styles.rateLabel}>Spiral Binding</Text>
          <Text style={styles.rateVal}>Rs. 180.00 / copy</Text>
        </View>
        <View style={styles.rateRow}>
          <Text style={styles.rateLabel}>Hard Cover Thesis Binding</Text>
          <Text style={styles.rateVal}>Rs. 650.00 / copy</Text>
        </View>
        <View style={styles.rateRow}>
          <Text style={styles.rateLabel}>Laminated Protective Cover</Text>
          <Text style={styles.rateVal}>Rs. 120.00 / copy</Text>
        </View>
        <View style={styles.rateRow}>
          <Text style={styles.rateLabel}>Urgent Express Priority Queue</Text>
          <Text style={styles.rateVal}>Rs. 150.00 / order</Text>
        </View>
      </View>

      <View style={[styles.card, { borderColor: '#6EE7B7', backgroundColor: '#ECFDF5' }]}>
        <Text style={[styles.cardTitle, { color: '#065F46' }]}>
          Automatic Student Bulk Discounts
        </Text>
        <View style={styles.rateRow}>
          <Text style={[styles.rateLabel, { color: '#047857', fontWeight: '600' }]}>
            50 – 199 Total Pages
          </Text>
          <Text style={[styles.rateVal, { color: '#059669' }]}>10% OFF</Text>
        </View>
        <View style={[styles.rateRow, { borderBottomWidth: 0 }]}>
          <Text style={[styles.rateLabel, { color: '#047857', fontWeight: '600' }]}>
            200+ Total Pages
          </Text>
          <Text style={[styles.rateVal, { color: '#059669' }]}>15% OFF</Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, paddingBottom: 32 },
  screenTitle: { fontSize: 22, fontWeight: '800', color: '#0F172A' },
  screenSubtitle: { fontSize: 13, color: '#64748B', marginTop: 3, marginBottom: 14 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 15,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A', marginBottom: 8 },
  rateRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  rateLabel: { fontSize: 13, color: '#475569' },
  rateVal: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
});
