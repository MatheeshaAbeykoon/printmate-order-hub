import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Switch,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { calculateMobilePrintPrice } from '../utils/mobilePricing';
import { submitMobileOrder } from '../services/mobileApi';

const PAPER_SIZES = ['A4', 'A3', 'Legal'];
const BINDINGS = [
  { key: 'none', label: 'None', extra: 'Free' },
  { key: 'staple', label: 'Staple', extra: '+Rs.10' },
  { key: 'spiral', label: 'Spiral', extra: '+Rs.180' },
  { key: 'hard', label: 'Hard Cover', extra: '+Rs.650' },
];

export default function OrderScreen({ baseUrl, defaultPhone, onOrderPlaced }) {
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState(defaultPhone || '');
  const [documentName, setDocumentName] = useState('');
  const [pickedFile, setPickedFile] = useState(null);

  const [paperSize, setPaperSize] = useState('A4');
  const [colorMode, setColorMode] = useState('bw');
  const [sided, setSided] = useState('single');
  const [pages, setPages] = useState('10');
  const [copies, setCopies] = useState('1');
  const [binding, setBinding] = useState('none');
  const [laminatedCover, setLaminatedCover] = useState(false);
  const [urgent, setUrgent] = useState(false);
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdOrder, setCreatedOrder] = useState(null);

  const quote = useMemo(
    () =>
      calculateMobilePrintPrice({
        paperSize,
        colorMode,
        sided,
        pages: Number(pages) || 1,
        copies: Number(copies) || 1,
        binding,
        laminatedCover,
        urgent,
      }),
    [paperSize, colorMode, sided, pages, copies, binding, laminatedCover, urgent]
  );

  async function handlePickDocument() {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/*', 'application/msword', '*/*'],
        copyToCacheDirectory: true,
      });

      if (!res.canceled && res.assets && res.assets[0]) {
        const asset = res.assets[0];
        setPickedFile(asset);
        setDocumentName(asset.name || 'Uploaded_Document.pdf');
      }
    } catch {
      setError('Could not open document picker on this device.');
    }
  }

  function stepNumber(currentStr, delta, min = 1, max = 5000) {
    const next = Math.max(min, Math.min(max, (parseInt(currentStr, 10) || 1) + delta));
    return String(next);
  }

  async function handlePlaceOrder() {
    setError('');
    setSubmitting(true);

    try {
      const payload = {
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        documentName: documentName.trim(),
        paperSize,
        colorMode,
        sided,
        pages: Number(pages) || 1,
        copies: Number(copies) || 1,
        binding,
        laminatedCover,
        urgent,
        notes: notes.trim(),
      };

      const order = await submitMobileOrder(baseUrl, payload, pickedFile);
      setCreatedOrder(order);
      onOrderPlaced(order, false);
    } catch (err) {
      setError(err.message || 'Unable to submit order. Check backend server URL.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.screenTitle}>New Printout Order</Text>
      <Text style={styles.screenSubtitle}>
        Pick your document, view live LKR pricing, and get a push alert when ready!
      </Text>

      {createdOrder && (
        <View style={styles.successBanner} testID="mobile-order-confirmed">
          <Text style={styles.successTitle}>
            Order {createdOrder.orderCode} Sent to Print Shop!
          </Text>
          <Text style={styles.successSub}>
            Total: Rs. {createdOrder.totalPrice.toFixed(2)} • Live status alerts enabled for{' '}
            {createdOrder.customerPhone}
          </Text>
          <TouchableOpacity
            style={styles.trackJumpBtn}
            onPress={() => onOrderPlaced(createdOrder, true)}
            testID="mobile-jump-track-btn"
          >
            <Text style={styles.trackJumpText}>Track Live Printing Status →</Text>
          </TouchableOpacity>
        </View>
      )}

      {Boolean(error) && (
        <View style={styles.errorBanner} testID="mobile-order-error">
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      {/* 1. Customer & File */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>1. Customer & File</Text>

        <Text style={styles.label}>Your Name *</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. Kasun Perera"
          value={customerName}
          onChangeText={setCustomerName}
          testID="mobile-input-name"
        />

        <Text style={styles.label}>Mobile Number (for Ready Alert) *</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. 0771234567"
          keyboardType="phone-pad"
          value={customerPhone}
          onChangeText={setCustomerPhone}
          testID="mobile-input-phone"
        />

        <TouchableOpacity
          style={styles.filePickerBtn}
          onPress={handlePickDocument}
          testID="mobile-pick-file-btn"
        >
          <Text style={styles.filePickerTitle}>
            {pickedFile ? `Selected: ${pickedFile.name}` : '📄 Tap to Pick PDF / Word / Image'}
          </Text>
          <Text style={styles.filePickerSub}>
            {pickedFile ? 'Tap again to replace file' : 'Uploads directly to shop print queue'}
          </Text>
        </TouchableOpacity>

        <Text style={styles.label}>Document Name *</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. Lecture_Notes_Week5.pdf"
          value={documentName}
          onChangeText={setDocumentName}
          testID="mobile-input-doc"
        />
      </View>

      {/* 2. Print Specs */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>2. Print Options</Text>

        <Text style={styles.label}>Paper Size</Text>
        <View style={styles.pillRow}>
          {PAPER_SIZES.map((sz) => (
            <TouchableOpacity
              key={sz}
              style={[styles.pill, paperSize === sz && styles.pillActive]}
              onPress={() => setPaperSize(sz)}
              testID={`mobile-size-${sz}`}
            >
              <Text style={[styles.pillText, paperSize === sz && styles.pillTextActive]}>
                {sz}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.label}>Color Mode</Text>
        <View style={styles.pillRow}>
          <TouchableOpacity
            style={[styles.pill, colorMode === 'bw' && styles.pillActive]}
            onPress={() => setColorMode('bw')}
            testID="mobile-color-bw"
          >
            <Text style={[styles.pillText, colorMode === 'bw' && styles.pillTextActive]}>
              Black & White
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.pill, colorMode === 'color' && styles.pillActive]}
            onPress={() => setColorMode('color')}
            testID="mobile-color-color"
          >
            <Text style={[styles.pillText, colorMode === 'color' && styles.pillTextActive]}>
              Full Color
            </Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.label}>Print Sides</Text>
        <View style={styles.pillRow}>
          <TouchableOpacity
            style={[styles.pill, sided === 'single' && styles.pillActive]}
            onPress={() => setSided('single')}
          >
            <Text style={[styles.pillText, sided === 'single' && styles.pillTextActive]}>
              Single-Sided
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.pill, sided === 'double' && styles.pillActive]}
            onPress={() => setSided('double')}
          >
            <Text style={[styles.pillText, sided === 'double' && styles.pillTextActive]}>
              Double-Sided
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.stepperGrid}>
          <View style={styles.stepperCol}>
            <Text style={styles.label}>Pages</Text>
            <View style={styles.stepperBox}>
              <TouchableOpacity
                style={styles.stepBtn}
                onPress={() => setPages(stepNumber(pages, -1, 1, 5000))}
              >
                <Text style={styles.stepBtnText}>−</Text>
              </TouchableOpacity>
              <TextInput
                style={styles.stepInput}
                keyboardType="numeric"
                value={pages}
                onChangeText={setPages}
                testID="mobile-input-pages"
              />
              <TouchableOpacity
                style={styles.stepBtn}
                onPress={() => setPages(stepNumber(pages, 1, 1, 5000))}
              >
                <Text style={styles.stepBtnText}>+</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.stepperCol}>
            <Text style={styles.label}>Copies</Text>
            <View style={styles.stepperBox}>
              <TouchableOpacity
                style={styles.stepBtn}
                onPress={() => setCopies(stepNumber(copies, -1, 1, 1000))}
              >
                <Text style={styles.stepBtnText}>−</Text>
              </TouchableOpacity>
              <TextInput
                style={styles.stepInput}
                keyboardType="numeric"
                value={copies}
                onChangeText={setCopies}
                testID="mobile-input-copies"
              />
              <TouchableOpacity
                style={styles.stepBtn}
                onPress={() => setCopies(stepNumber(copies, 1, 1, 1000))}
              >
                <Text style={styles.stepBtnText}>+</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        <Text style={styles.label}>Binding</Text>
        <View style={styles.bindGrid}>
          {BINDINGS.map((b) => (
            <TouchableOpacity
              key={b.key}
              style={[styles.bindChip, binding === b.key && styles.pillActive]}
              onPress={() => setBinding(b.key)}
            >
              <Text style={[styles.bindLabel, binding === b.key && styles.pillTextActive]}>
                {b.label}
              </Text>
              <Text style={styles.bindExtra}>{b.extra}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.switchRow}>
          <View>
            <Text style={styles.switchTitle}>Laminated Protective Cover</Text>
            <Text style={styles.switchSub}>+Rs. 120 per copy</Text>
          </View>
          <Switch value={laminatedCover} onValueChange={setLaminatedCover} />
        </View>

        <View style={styles.switchRow}>
          <View>
            <Text style={[styles.switchTitle, { color: '#DC2626' }]}>
              ⚡ Urgent Express Priority
            </Text>
            <Text style={styles.switchSub}>Jumps to top of shop queue (+Rs. 150)</Text>
          </View>
          <Switch value={urgent} onValueChange={setUrgent} />
        </View>

        <Text style={styles.label}>Special Notes (Optional)</Text>
        <TextInput
          style={[styles.input, { height: 64, textAlignVertical: 'top' }]}
          multiline
          placeholder="e.g. Print cover page in color..."
          value={notes}
          onChangeText={setNotes}
        />
      </View>

      {/* 3. Live Price Receipt */}
      <View style={styles.receiptCard} testID="mobile-price-card">
        <Text style={styles.sectionTitle}>Live Price Breakdown (LKR)</Text>

        <View style={styles.receiptRow}>
          <Text style={styles.receiptLabel}>
            Rate ({paperSize} • {colorMode.toUpperCase()} • {sided})
          </Text>
          <Text style={styles.receiptVal}>Rs. {quote.ratePerPage.toFixed(2)} / p</Text>
        </View>

        <View style={styles.receiptRow}>
          <Text style={styles.receiptLabel}>Print Cost ({quote.totalPages} pages)</Text>
          <Text style={styles.receiptVal}>Rs. {quote.basePrintCost.toFixed(2)}</Text>
        </View>

        {quote.discountAmount > 0 && (
          <View style={styles.receiptRow}>
            <Text style={[styles.receiptLabel, { color: '#059669', fontWeight: '700' }]}>
              {quote.discountLabel}
            </Text>
            <Text style={[styles.receiptVal, { color: '#059669' }]}>
              -Rs. {quote.discountAmount.toFixed(2)}
            </Text>
          </View>
        )}

        {quote.bindingCost > 0 && (
          <View style={styles.receiptRow}>
            <Text style={styles.receiptLabel}>Binding</Text>
            <Text style={styles.receiptVal}>Rs. {quote.bindingCost.toFixed(2)}</Text>
          </View>
        )}

        {quote.laminatingCost > 0 && (
          <View style={styles.receiptRow}>
            <Text style={styles.receiptLabel}>Laminated Cover</Text>
            <Text style={styles.receiptVal}>Rs. {quote.laminatingCost.toFixed(2)}</Text>
          </View>
        )}

        {quote.urgentCost > 0 && (
          <View style={styles.receiptRow}>
            <Text style={styles.receiptLabel}>Urgent Express Fee</Text>
            <Text style={styles.receiptVal}>Rs. {quote.urgentCost.toFixed(2)}</Text>
          </View>
        )}

        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Estimated Total</Text>
          <Text style={styles.totalAmount} testID="mobile-price-total">
            Rs. {quote.totalPrice.toFixed(2)}
          </Text>
        </View>

        <TouchableOpacity
          style={[styles.submitBtn, submitting && { opacity: 0.65 }]}
          onPress={handlePlaceOrder}
          disabled={submitting}
          testID="mobile-submit-btn"
        >
          {submitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.submitBtnText}>Send Order to Print Shop</Text>
          )}
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, paddingBottom: 36 },
  screenTitle: { fontSize: 22, fontWeight: '800', color: '#0F172A' },
  screenSubtitle: { fontSize: 13, color: '#64748B', marginTop: 3, marginBottom: 14 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  receiptCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1.5,
    borderColor: '#BFDBFE',
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#0F172A', marginBottom: 12 },
  label: { fontSize: 13, fontWeight: '600', color: '#334155', marginBottom: 6, marginTop: 6 },
  input: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0F172A',
    backgroundColor: '#F8FAFC',
    marginBottom: 6,
  },
  filePickerBtn: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#3B82F6',
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    marginVertical: 10,
  },
  filePickerTitle: { fontWeight: '700', color: '#1D4ED8', fontSize: 14 },
  filePickerSub: { fontSize: 12, color: '#64748B', marginTop: 3 },
  pillRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  pill: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
  },
  pillActive: {
    borderColor: '#2563EB',
    backgroundColor: '#EFF6FF',
  },
  pillText: { fontSize: 13, fontWeight: '600', color: '#475569' },
  pillTextActive: { color: '#1D4ED8', fontWeight: '700' },
  stepperGrid: { flexDirection: 'row', gap: 12, marginVertical: 6 },
  stepperCol: { flex: 1 },
  stepperBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#F8FAFC',
  },
  stepBtn: { paddingHorizontal: 14, paddingVertical: 10, backgroundColor: '#E2E8F0' },
  stepBtnText: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  stepInput: { flex: 1, textAlign: 'center', fontSize: 15, fontWeight: '700', color: '#0F172A' },
  bindGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  bindChip: {
    width: '48%',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
  },
  bindLabel: { fontSize: 13, fontWeight: '700', color: '#334155' },
  bindExtra: { fontSize: 11, color: '#64748B', marginTop: 2 },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  switchTitle: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  switchSub: { fontSize: 11, color: '#64748B' },
  receiptRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  receiptLabel: { fontSize: 13, color: '#475569' },
  receiptVal: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    paddingTop: 12,
    marginTop: 6,
  },
  totalLabel: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  totalAmount: { fontSize: 22, fontWeight: '800', color: '#1D4ED8' },
  submitBtn: {
    marginTop: 14,
    backgroundColor: '#2563EB',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  submitBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  errorBanner: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderWidth: 1,
    padding: 12,
    borderRadius: 10,
    marginBottom: 12,
  },
  errorText: { color: '#DC2626', fontSize: 13, fontWeight: '600' },
  successBanner: {
    backgroundColor: '#ECFDF5',
    borderColor: '#6EE7B7',
    borderWidth: 1,
    padding: 14,
    borderRadius: 12,
    marginBottom: 14,
  },
  successTitle: { color: '#065F46', fontWeight: '800', fontSize: 15 },
  successSub: { color: '#047857', fontSize: 13, marginTop: 4 },
  trackJumpBtn: {
    marginTop: 10,
    backgroundColor: '#059669',
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  trackJumpText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
});
