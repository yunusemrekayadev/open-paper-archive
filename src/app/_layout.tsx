import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { ArchiveProvider, productionStore, useAppearance } from '../presentation/runtime';

function Navigation() {
  const { colors, l, isDark } = useAppearance();
  return <>
    <StatusBar style={isDark ? 'light' : 'dark'} />
    <Stack screenOptions={{ headerStyle:{backgroundColor:colors.paper},headerTintColor:colors.ink,
      headerShadowVisible:false,contentStyle:{backgroundColor:colors.paper} }}>
      <Stack.Screen name="index" options={{ title:l.app }} />
      <Stack.Screen name="saved" options={{ title:l.saved }} />
      <Stack.Screen name="settings" options={{ title:l.settings }} />
      <Stack.Screen name="paper/[id]" options={{ title:l.article }} />
    </Stack>
  </>;
}
export default function Layout() {
  const [store] = useState(productionStore);
  return <ArchiveProvider store={store}><Navigation /></ArchiveProvider>;
}
