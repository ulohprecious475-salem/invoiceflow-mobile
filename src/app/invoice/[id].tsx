import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { api, koboToPlain, naira, nairaToKobo, statusColor } from '../../lib/api';

const newKey = () => `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

export default function InvoiceDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [invoice, setInvoice] = useState<any>(null);
  const [payer, setPayer] = useState<any>(null);
  const [recipient, setRecipient] = useState<any>(null);
  const [amount, setAmount] = useState('');
  const [payment, setPayment] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  // one idempotency key per amount, so a retry of the same payment cannot double-pay
  const keyRef = useRef({ amount: '', key: '' });
  const keyFor = (kobo: string) => {
    if (keyRef.current.amount !== kobo) keyRef.current = { amount: kobo, key: newKey() };
    return keyRef.current.key;
  };

  const load = useCallback(async () => {
    try {
      const inv = await api(`/invoices/${id}`);
      setInvoice(inv);
      const pays = await api(`/payments?invoiceId=${inv.id}`);
      setPayment(pays.find((p: any) => p.status === 'PROCESSING') || null);
      setAmount((prev) => prev || koboToPlain(inv.totalAmount));
      const accts = await api(`/accounts?businessId=${inv.businessId}`);
      setPayer(accts.find((a: any) => a.type === 'CUSTOMER_WALLET') || null);
      setRecipient(accts.find((a: any) => a.type === 'BUSINESS_WALLET') || null);
    } catch (e: any) {
      setMsg(e.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const pay = async () => {
    const kobo = nairaToKobo(amount);
    if (!kobo) return setMsg('Enter a valid amount, e.g. 32250.00');
    if (!payer || !recipient) return setMsg('Could not find the wallets for this business.');
    setBusy(true);
    setMsg('');
    try {
      const res = await api('/payments', {
        method: 'POST',
        headers: { 'idempotency-key': keyFor(kobo) },
        body: JSON.stringify({
          invoiceId: invoice.id,
          payerAccountId: payer.id,
          recipientAccountId: recipient.id,
          amountKobo: kobo,
        }),
      });
      setPayment(res);
      setMsg('Payment submitted. Waiting for the provider to confirm.');
      await load();
    } catch (e: any) {
      setMsg(e.message);
    } finally {
      setBusy(false);
    }
  };

  // demo mode: simulates the provider's webhook
  const confirm = async (kind: 'settle' | 'fail') => {
    if (!payment?.id) return;
    setBusy(true);
    try {
      await api(`/demo/payments/${payment.id}/${kind}`, { method: 'POST' });
      setMsg(kind === 'settle' ? 'Payment settled.' : 'Payment failed and reversed.');
      setPayment(null);
      await load();
    } catch (e: any) {
      setMsg(e.message);
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <ActivityIndicator style={{ marginTop: 40 }} />;
  if (!invoice) return <Text style={s.error}>{msg || 'Invoice not found.'}</Text>;

  const canPay = ['ISSUED', 'PARTIALLY_PAID'].includes(invoice.status) && !payment;

  return (
    <ScrollView style={s.container} contentContainerStyle={{ padding: 16 }}>
      <View style={s.card}>
        <View style={s.row}>
          <Text style={s.title}>{invoice.invoiceNumber}</Text>
          <Text style={[s.badge, { backgroundColor: statusColor(invoice.status) }]}>
            {invoice.status.replace('_', ' ')}
          </Text>
        </View>
        <Text style={s.muted}>{invoice.business?.name}</Text>
        <Text style={s.amount}>{naira(invoice.totalAmount)}</Text>
        <Text style={s.muted}>
          Subtotal {naira(invoice.subtotal)} + VAT {naira(invoice.taxTotal)}
        </Text>
        {invoice.nrsReference ? <Text style={s.muted}>NRS ref: {invoice.nrsReference}</Text> : null}
      </View>

      <Text style={s.section}>Items</Text>
      <View style={s.card}>
        {invoice.lineItems.map((li: any) => (
          <View key={li.id} style={s.item}>
            <Text style={s.itemTitle}>{li.description}</Text>
            <Text style={s.muted}>
              {li.quantity} × {naira(li.unitPrice)} · tax {li.taxRate}%
            </Text>
            <Text style={s.itemTotal}>{naira(li.lineTotal)}</Text>
          </View>
        ))}
      </View>

      {canPay ? (
        <>
          <Text style={s.section}>Pay this invoice</Text>
          <View style={s.card}>
            <Text style={s.muted}>
              From: {payer ? `${payer.name} (${naira(payer.balance)})` : 'wallet not found'}
            </Text>
            <Text style={s.muted}>To: {recipient ? recipient.name : 'wallet not found'}</Text>
            <Text style={s.label}>Amount (₦)</Text>
            <TextInput
              style={s.input}
              value={amount}
              onChangeText={setAmount}
              keyboardType="decimal-pad"
            />
            <Pressable style={[s.btn, busy && s.btnOff]} onPress={pay} disabled={busy}>
              <Text style={s.btnText}>{busy ? 'Please wait...' : 'Pay now'}</Text>
            </Pressable>
          </View>
        </>
      ) : null}

      {payment ? (
        <View style={s.card}>
          <Text style={s.itemTitle}>Demo: simulate the provider</Text>
          <Pressable style={[s.btn, busy && s.btnOff]} onPress={() => confirm('settle')} disabled={busy}>
            <Text style={s.btnText}>Confirm payment</Text>
          </Pressable>
          <Pressable style={[s.btn, s.btnRed, busy && s.btnOff]} onPress={() => confirm('fail')} disabled={busy}>
            <Text style={s.btnText}>Fail payment</Text>
          </Pressable>
        </View>
      ) : null}

      {msg ? <Text style={s.msg}>{msg}</Text> : null}

      <Text style={s.section}>Status history</Text>
      <View style={s.card}>
        {invoice.statusHistory.map((h: any) => (
          <View key={h.id} style={s.item}>
            <Text style={s.itemTitle}>
              {h.fromStatus ? `${h.fromStatus} → ${h.toStatus}` : h.toStatus}
            </Text>
            <Text style={s.muted}>{h.reason}</Text>
            <Text style={s.muted}>{new Date(h.createdAt).toLocaleString()}</Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f3f4f6' },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 14, marginBottom: 12 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 20, fontWeight: '700' },
  badge: { color: '#fff', fontSize: 11, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, overflow: 'hidden' },
  amount: { fontSize: 26, fontWeight: '700', marginVertical: 6 },
  muted: { color: '#6b7280', fontSize: 13, marginTop: 2 },
  section: { fontSize: 15, fontWeight: '700', marginTop: 8, marginBottom: 6, color: '#374151' },
  item: { paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#e5e7eb' },
  itemTitle: { fontWeight: '600', fontSize: 15 },
  itemTotal: { fontWeight: '700', marginTop: 2 },
  label: { marginTop: 12, marginBottom: 4, fontWeight: '600' },
  input: { borderWidth: 1, borderColor: '#d1d5db', borderRadius: 8, padding: 12, fontSize: 16 },
  btn: { backgroundColor: '#0f766e', padding: 14, borderRadius: 8, alignItems: 'center', marginTop: 12 },
  btnRed: { backgroundColor: '#b91c1c' },
  btnOff: { opacity: 0.6 },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  msg: { textAlign: 'center', marginVertical: 8, color: '#374151' },
  error: { color: '#b91c1c', textAlign: 'center', margin: 24 },
});