import Constants from 'expo-constants'
import { Platform } from 'react-native'

/**
 * Where the API lives. On a phone running Expo Go, "localhost" is the phone,
 * so reuse the LAN address of the computer Metro is served from.
 */
function resolveBase(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL
  if (fromEnv) return fromEnv.replace(/\/$/, '')
  if (Platform.OS === 'web' && typeof window !== 'undefined') return `${window.location.protocol}//${window.location.hostname}:4000`
  const host = Constants.expoConfig?.hostUri?.split(':')[0]
  if (host) return `http://${host}:4000`
  return Platform.OS === 'android' ? 'http://10.0.2.2:4000' : 'http://localhost:4000'
}
export const API_BASE = resolveBase()
