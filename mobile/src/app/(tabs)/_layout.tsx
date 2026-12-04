import { BlurView } from 'expo-blur'
import { Redirect } from 'expo-router'
import { Tabs } from 'expo-router/js-tabs'
import { SymbolView, type SymbolViewProps } from 'expo-symbols'
import { Pressable, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { AppBar } from '@/components/ui'
import { useSession } from '@/lib/session'
import { C } from '@/lib/theme'

const ICONS: Record<string, SymbolViewProps['name']> = {
  index: { ios: 'house', android: 'home', web: 'home' },
  submit: { ios: 'plus', android: 'add', web: 'add' },
  review: { ios: 'book', android: 'menu_book', web: 'menu_book' },
  forum: { ios: 'bubble.left.and.bubble.right', android: 'forum', web: 'forum' },
  profile: { ios: 'person', android: 'person', web: 'person' },
}

/** Floating pill tab bar from the Luma reference: icons on frosted glass, the active one on a white circle. */
function PillTabBar({ state, descriptors, navigateToTab }: { state: { index: number; routes: { key: string; name: string }[] }; descriptors: Record<string, { options: { title?: string } }>; navigateToTab: (key: string) => void }) {
  const insets = useSafeAreaInsets()
  return (
    <View pointerEvents="box-none" style={[st.wrap, { bottom: Math.max(insets.bottom, 12) + 4 }]}>
      <BlurView intensity={40} tint="light" style={st.bar}>
        {state.routes.map((route: { key: string; name: string }, i: number) => {
          const focused = state.index === i
          const label = descriptors[route.key].options.title ?? route.name
          return (
            <Pressable key={route.key} accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: focused }}
              onPress={() => { if (!focused) navigateToTab(route.key) }}
              style={[st.item, focused && st.itemOn]}>
              <SymbolView name={ICONS[route.name]} tintColor={C.ink} size={22} />
            </Pressable>
          )
        })}
      </BlurView>
    </View>
  )
}

export default function TabsLayout() {
  const { me, ready } = useSession()
  if (!ready) return null
  if (!me) return <Redirect href="/welcome" />
  return (
    <Tabs tabBar={(props) => <PillTabBar {...props} />}
      screenOptions={{ header: () => <AppBar />, sceneStyle: { backgroundColor: 'transparent' } }}>
      <Tabs.Screen name="index" options={{ title: 'Case library' }} />
      <Tabs.Screen name="submit" options={{ title: 'Submit a case' }} />
      <Tabs.Screen name="review" options={{ title: 'Review' }} />
      <Tabs.Screen name="forum" options={{ title: 'Forum' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
    </Tabs>
  )
}

const st = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  bar: { flexDirection: 'row', gap: 6, padding: 6, borderRadius: 999, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.45)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.7)' },
  item: { width: 56, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  itemOn: { backgroundColor: C.white, shadowColor: '#363060', shadowOpacity: 0.12, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
})
