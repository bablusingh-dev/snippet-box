import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import React, { useEffect, useState } from 'react';
import { useColorScheme, View, ActivityIndicator } from 'react-native';
import { Stack } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ToastProvider } from '@/components/toast';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { initDatabase } from '@/utils/db';
import { ensureDirectoriesExist } from '@/utils/fs';

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const [isDbReady, setIsDbReady] = useState(false);

  useEffect(() => {
    async function prepareApp() {
      try {
        await initDatabase();
        await ensureDirectoriesExist();
        console.log('App initialized: database and folders ready.');
        setIsDbReady(true);
      } catch (e) {
        console.error('Failed to initialize app storage:', e);
      }
    }
    prepareApp();
  }, []);

  if (!isDbReady) {
    const isDark = colorScheme === 'dark';
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: isDark ? '#09090b' : '#f8fafc',
          justifyContent: 'center',
          alignItems: 'center',
        }}
      >
        <ActivityIndicator size="large" color="#f97316" />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <ToastProvider>
        <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
          <AnimatedSplashOverlay />
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="snippet/create" options={{ presentation: 'modal' }} />
            <Stack.Screen name="snippet/details/[id]" />
            <Stack.Screen name="snippet/edit/[id]" />
          </Stack>
        </ThemeProvider>
      </ToastProvider>
    </SafeAreaProvider>
  );
}
