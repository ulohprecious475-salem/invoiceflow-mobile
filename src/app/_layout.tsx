import { Stack } from 'expo-router';

export default function Layout() {
  return (
    <Stack screenOptions={{ headerStyle: { backgroundColor: '#0f766e' }, headerTintColor: '#fff' }}>
      <Stack.Screen name="index" options={{ title: 'InvoiceFlow' }} />
      <Stack.Screen name="invoice/[id]" options={{ title: 'Invoice' }} />
    </Stack>
  );
}