import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { api, naira, statusColor } from '../lib/api';

const FILTERS = ['ALL', 'DRAFT', 'ISSUED', 'PARTIALLY_PAID', 'PAID', 'CANCELLED'];

export default function InvoiceList() {
  const router = useRouter();
  const [items, setItems] = useState<any[]>([]);
  const [page, setPage] = useState(1);
  const [hasNext, setHasNext] = useState(false);
  const [status, setStatus] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async (p: number, replace: boolean, st: string) => {
    setLoading(true);
    setError('');
    try {
      const q = `?page=${p}&limit=10` + (st !== 'ALL' ? `&status=${st}` : '');
      const res = await api(`/invoices${q}`);
      setItems((prev) => (replace ? res.data : [...prev, ...res.data]));
      setPage(p);
      setHasNext(res.pagination.hasNextPage);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  // reloads when the screen comes back into view (e.g. after paying)
  useFocusEffect(
    useCallback(() => {
      load(1, true, status);
    }, [load, status])
  );

  return (
    <View style={s.container}>
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
          {FILTERS.map((f) => (
            <Pressable key={f} onPress={() => setStatus(f)} style={[s.chip, status === f && s.chipOn]}>
              <Text style={[s.chipText, status === f && s.chipTextOn]}>{f.replace('_', ' ')}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      {error ? <Text style={s.error}>{error}</Text> : null}

      <FlatList
        data={items}
        keyExtractor={(i) => i.id}
        contentContainerStyle={{ padding: 16 }}
        refreshing={loading && page === 1}
        onRefresh={() => load(1, true, status)}
        ListEmptyComponent={
          !loading ? <Text style={s.muted}>No invoices found.</Text> : undefined
        }
        renderItem={({ item }) => (
          <Pressable style={s.card} onPress={() => router.push(`/invoice/${item.id}` as any)}>
            <View style={s.row}>
              <Text style={s.title}>{item.invoiceNumber}</Text>
              <Text style={[s.badge, { backgroundColor: statusColor(item.status) }]}>
                {item.status.replace('_', ' ')}
              </Text>
            </View>
            <Text style={s.muted}>{item.business?.name}</Text>
            <Text style={s.amount}>{naira(item.totalAmount)}</Text>
            <Text style={s.muted}>Due {new Date(item.dueDate).toLocaleDateString()}</Text>
          </Pressable>
        )}
        ListFooterComponent={
          loading ? (
            <ActivityIndicator style={{ margin: 16 }} />
          ) : hasNext ? (
            <Pressable style={s.more} onPress={() => load(page + 1, false, status)}>
              <Text style={s.moreText}>Load more</Text>
            </Pressable>
          ) : undefined
        }
      />
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f3f4f6' },
  chips: { padding: 12, gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: '#fff', borderWidth: 1, borderColor: '#d1d5db' },
  chipOn: { backgroundColor: '#0f766e', borderColor: '#0f766e' },
  chipText: { color: '#374151', fontSize: 13 },
  chipTextOn: { color: '#fff' },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 14, marginBottom: 12 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 17, fontWeight: '700' },
  badge: { color: '#fff', fontSize: 11, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, overflow: 'hidden' },
  amount: { fontSize: 20, fontWeight: '700', marginVertical: 6 },
  muted: { color: '#6b7280', fontSize: 13 },
  error: { color: '#b91c1c', textAlign: 'center', padding: 8 },
  more: { padding: 14, alignItems: 'center' },
  moreText: { color: '#0f766e', fontWeight: '700' },
});