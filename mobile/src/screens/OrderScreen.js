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
  Linking,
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

function buildMobileWhatsAppUrl(phone, text) {
  const digits = String(phone || '').replace(/[^\d+]/g, '');
  let intl = digits.replace(/^\+/, '');
  if (/^0\d{9}$/.test(digits)) {
    intl = `94${digits.slice(1)}`;
  }
  return `https://wa.me/${intl}?text=${encodeURIComponent(text)}`;
}

export default function OrderScreen({
  baseUrl,
  defaultPhone,
  onPreparePhone,
  onOrderPlaced,
}) {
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
      if (onPreparePhone && customerPhone) {
        onPreparePhone(customerPhone.trim());
      }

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

      const { order, notification } = await submitMobileOrder(
        baseUrl,
        payload,
        pickedFile
      );
      setCreatedOrder(order);
      onOrderPlaced(order, false, notification);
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
            ✅ Order {createdOrder.orderCode} Sent to Print Shop!
          </Text>
          <Text style={styles.successSub}>
            Total: Rs. {createdOrder.totalPrice.toFixed(2)} • Live alerts linked to{' '}
            {createdOrder.customerPhone}
          </Text>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
            <TouchableOpacity
              style={styles.trackJumpBtn}
              onPress={() => onOrderPlaced(createdOrder, true)}
              testID="mobile-jump-track-btn"
            >
              <Text style={styles.trackJumpText}>Track Live Status →</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.trackJumpBtn, { backgroundColor: '#0D9488' }]}
              onPress={() =>
                Linking.openURL(
                  buildMobileWhatsAppUrl(
                    createdOrder.customerPhone,
                    `PrintMate Order Confirmed!\nCode: ${createdOrder.orderCode}\nFile: ${createdOrder.documentName}\nTotal: Rs. ${createdOrder.totalPrice.toFixed(2)}`
                  )
                )
              }
            >
              <Text style={styles.trackJumpText}>WhatsApp Receipt</Text>
            </TouchableOpacity>
          </View>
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
          placeholderTextColor="#647B96"
          value={customerName}
          onChangeText={setCustomerName}
          testID="mobile-input-name"
        />

        <Text style={styles.label}>Mobile Number (for Ready Alert) *</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. 0771234567"
          placeholderTextColor="#647B96"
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
          placeholderTextColor="#647B96"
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
            <Text style={[styles.switchTitle, { color: '#FB7185' }]}>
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
          placeholderTextColor="#647B96"
          value={notes}
          onChangeText={setNotes}
        />
      </View>

      {/* 3. Live Price Receipt with Top CMYK Strip */}
      <View style={styles.receiptCard} testID="mobile-price-card">
        <View style={styles.cmykTop}>
          <View style={{ flex: 1, backgroundColor: '#0088EE' }} />
          <View style={{ flex: 1, backgroundColor: '#C9186A' }} />
          <View style={{ flex: 1, backgroundColor: '#D4AF00' }} />
        </View>

        <View style={{ padding: 16 }}>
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
              <Text style={[styles.receiptLabel, { color: '#4ADE80', fontWeight: '700' }]}>
                {quote.discountLabel}
              </Text>
              <Text style={[styles.receiptVal, { color: '#4ADE80' }]}>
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
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, paddingBottom: 36 },
  screenTitle: { fontSize: 22, fontWeight: '800', color: '#FFFFFF' },
  screenSubtitle: { fontSize: 13, color: '#CBD5E1', marginTop: 3, marginBottom: 14 },
  card: {
    backgroundColor: 'rgba(5, 11, 24, 0.78)',
    borderRadius: 14,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: 'rgba(29, 140, 248, 0.3)',
  },
  receiptCard: {
    backgroundColor: 'rgba(5, 11, 24, 0.86)',
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(0, 140, 255, 0.5)',
  },
  cmykTop: { flexDirection: 'row', height: 4 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#FFFFFF', marginBottom: 12 },
  label: { fontSize: 13, fontWeight: '600', color: '#D1E0F0', marginBottom: 6, marginTop: 6 },
  input: {
    borderWidth: 1,
    borderColor: 'rgba(29, 140, 248, 0.32)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#FFFFFF',
    backgroundColor: 'rgba(3, 8, 20, 0.82)',
    marginBottom: 6,
  },
  filePickerBtn: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#38A8FF',
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
    backgroundColor: 'rgba(0, 85, 255, 0.14)',
    marginVertical: 10,
  },
  filePickerTitle: { fontWeight: '700', color: '#7CC4FF', fontSize: 14 },
  filePickerSub: { fontSize: 12, color: '#9FB3C8', marginTop: 3 },
  pillRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  pill: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(29, 140, 248, 0.25)',
    backgroundColor: 'rgba(3, 8, 20, 0.78)',
    alignItems: 'center',
  },
  pillActive: {
    borderColor: '#2997FF',
    backgroundColor: 'rgba(0, 102, 255, 0.32)',
  },
  pillText: { fontSize: 13, fontWeight: '600', color: '#CBD5E1' },
  pillTextActive: { color: '#7CC4FF', fontWeight: '700' },
  stepperGrid: { flexDirection: 'row', gap: 12, marginVertical: 6 },
  stepperCol: { flex: 1 },
  stepperBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(29, 140, 248, 0.32)',
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: 'rgba(3, 8, 20, 0.82)',
  },
  stepBtn: { paddingHorizontal: 14, paddingVertical: 10, backgroundColor: 'rgba(29, 140, 248, 0.22)' },
  stepBtnText: { fontSize: 16, fontWeight: '800', color: '#7CC4FF' },
  stepInput: { flex: 1, textAlign: 'center', fontSize: 15, fontWeight: '700', color: '#FFFFFF' },
  bindGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  bindChip: {
    width: '48%',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(29, 140, 248, 0.25)',
    backgroundColor: 'rgba(3, 8, 20, 0.78)',
  },
  bindLabel: { fontSize: 13, fontWeight: '700', color: '#E2E8F0' },
  bindExtra: { fontSize: 11, color: '#9FB3C8', marginTop: 2 },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(29, 140, 248, 0.16)',
  },
  switchTitle: { fontSize: 13, fontWeight: '700', color: '#FFFFFF' },
  switchSub: { fontSize: 11, color: '#9FB3C8' },
  receiptRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(29, 140, 248, 0.18)',
  },
  receiptLabel: { fontSize: 13, color: '#CBD5E1' },
  receiptVal: { fontSize: 13, fontWeight: '700', color: '#FFFFFF' },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    paddingTop: 12,
    marginTop: 6,
  },
  totalLabel: { fontSize: 15, fontWeight: '700', color: '#FFFFFF' },
  totalAmount: { fontSize: 22, fontWeight: '800', color: '#38A8FF' },
  submitBtn: {
    marginTop: 14,
    backgroundColor: '#0066FF',
    borderWidth: 1,
    borderColor: '#60B9FF',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  submitBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  errorBanner: {
    backgroundColor: 'rgba(115, 22, 32, 0.85)',
    borderColor: 'rgba(248, 113, 113, 0.5)',
    borderWidth: 1,
    padding: 12,
    borderRadius: 10,
    marginBottom: 12,
  },
  errorText: { color: '#FECACA', fontSize: 13, fontWeight: '600' },
  successBanner: {
    backgroundColor: 'rgba(5, 62, 43, 0.88)',
    borderColor: '#34D399',
    borderWidth: 1,
    padding: 14,
    borderRadius: 12,
    marginBottom: 14,
  },
  successTitle: { color: '#ECFDF5', fontWeight: '800', fontSize: 15 },
  successSub: { color: '#A7F3D0', fontSize: 13, marginTop: 4 },
  trackJumpBtn: {
    backgroundColor: '#059669',
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 8,
  },
  trackJumpText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
});
