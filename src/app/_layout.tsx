import {
  BarlowCondensed_600SemiBold,
  BarlowCondensed_700Bold,
} from '@expo-google-fonts/barlow-condensed';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from '@expo-google-fonts/inter';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { strings } from '@/content/strings.en';
import { useDatabaseMigrations } from '@/db/client';
import { AppDataProvider } from '@/state/AppData';
import { AppText } from '@/ui/components';
import { ThemeProvider, useTheme } from '@/ui/theme';
import { space } from '@/ui/tokens';

SplashScreen.preventAutoHideAsync();

function RootStack() {
  const { scheme, colors } = useTheme();
  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
        <Stack.Screen name="health" options={{ presentation: 'modal' }} />
        <Stack.Screen name="preview" />
        <Stack.Screen name="pause" options={{ presentation: 'modal' }} />
        <Stack.Screen name="player" options={{ presentation: 'fullScreenModal', gestureEnabled: false }} />
        <Stack.Screen name="finish" options={{ gestureEnabled: false }} />
      </Stack>
    </>
  );
}

function DatabaseError({ message }: { message: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, padding: space.lg, justifyContent: 'center', gap: space.sm }}>
      <AppText variant="title">{strings.errors.databaseTitle}</AppText>
      <AppText muted>{strings.errors.databaseBody}</AppText>
      <AppText variant="caption" muted>
        {message}
      </AppText>
    </View>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    BarlowCondensed_600SemiBold,
    BarlowCondensed_700Bold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
  });
  const { success: dbReady, error: dbError } = useDatabaseMigrations();

  const ready = (fontsLoaded || !!fontError) && (dbReady || !!dbError);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        {dbError ? (
          <DatabaseError message={dbError.message} />
        ) : (
          <AppDataProvider>
            <RootStack />
          </AppDataProvider>
        )}
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
