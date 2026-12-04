import { Poppins_700Bold } from '@expo-google-fonts/poppins'
import { Outfit_300Light, Outfit_400Regular, Outfit_500Medium, Outfit_600SemiBold, Outfit_700Bold, useFonts } from '@expo-google-fonts/outfit'
import { DefaultTheme, Stack, ThemeProvider } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect } from 'react'
import { View } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { Backdrop } from '@/components/ui'
import { SessionProvider } from '@/lib/session'
import { C, F } from '@/lib/theme'

SplashScreen.preventAutoHideAsync()

const theme = { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: 'transparent', card: 'transparent', primary: C.accent, text: C.ink } }

export default function RootLayout() {
  const [loaded, error] = useFonts({ Outfit_300Light, Outfit_400Regular, Outfit_500Medium, Outfit_600SemiBold, Outfit_700Bold, Poppins_700Bold })

  useEffect(() => { if (loaded || error) SplashScreen.hideAsync() }, [loaded, error])
  if (!loaded && !error) return null

  return (
    <SafeAreaProvider>
      <SessionProvider>
        <ThemeProvider value={theme}>
          <View style={{ flex: 1 }}>
            <Backdrop />
            <StatusBar style="dark" />
            <Stack
              screenOptions={{
                headerTransparent: true,
                headerTintColor: C.ink,
                headerTitleStyle: { fontFamily: F.medium, fontSize: 17 },
                headerShadowVisible: false,
                contentStyle: { backgroundColor: 'transparent' },
                headerBackTitle: 'Back',
              }}>
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen name="welcome" options={{ headerShown: false, gestureEnabled: false }} />
              <Stack.Screen name="case/[id]" options={{ title: '', headerBlurEffect: 'light' }} />
              <Stack.Screen name="forum/[id]" options={{ title: '', headerBlurEffect: 'light' }} />
              <Stack.Screen name="forum/new" options={{ title: 'New post', presentation: 'modal', headerBlurEffect: 'light' }} />
            </Stack>
          </View>
        </ThemeProvider>
      </SessionProvider>
    </SafeAreaProvider>
  )
}
