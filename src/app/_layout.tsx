import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { Stack } from 'expo-router';
import { AuthContext, useAuth } from '../lib/auth-context';
import { clearToken, loadToken, saveToken, setUnauthorizedHandler } from '../lib/session';

function LogoutButton() {
  const { signOut } = useAuth();
  return (
    <Pressable onPress={signOut}>
      <Text style={{ color: '#fff', fontWeight: '700' }}>Logout</Text>
    </Pressable>
  );
}

export default function Layout() {
  const [ready, setReady] = useState(false);
  const [signedIn, setSignedIn] = useState(false);

  const auth = useMemo(
    () => ({
      signIn: async (t: string) => {
        await saveToken(t);
        setSignedIn(true);
      },
      signOut: async () => {
        await clearToken();
        setSignedIn(false);
      },
    }),
    []
  );

  useEffect(() => {
    setUnauthorizedHandler(() => auth.signOut());
    loadToken().then((t) => {
      setSignedIn(!!t);
      setReady(true);
    });
  }, [auth]);

  if (!ready) {
    return (
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <AuthContext.Provider value={auth}>
      <Stack screenOptions={{ headerStyle: { backgroundColor: '#0f766e' }, headerTintColor: '#fff' }}>
        <Stack.Protected guard={signedIn}>
          <Stack.Screen
            name="index"
            options={{ title: 'InvoiceFlow', headerRight: () => <LogoutButton /> }}
          />
          <Stack.Screen name="invoice/[id]" options={{ title: 'Invoice' }} />
        </Stack.Protected>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="login" options={{ title: 'Log in' }} />
        </Stack.Protected>
      </Stack>
    </AuthContext.Provider>
  );
}