import { useFocusEffect } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
import { FlatList, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import CaseCard from '@/components/CaseCard'
import DailyCard from '@/components/DailyCard'
import { Alert, Button, Chip, H1, PickerField, s, T, TAB_BAR_SPACE } from '@/components/ui'
import { api, STATUS, type CaseSummary, type Facets, type Status } from '@/lib/api'
import { useSession } from '@/lib/session'
import { C, R } from '@/lib/theme'

const LABELS: Record<string, string> = {
  region: 'Country', institution: 'Institution', category: 'Category', status: 'Status', fitz: 'Fitzpatrick',
  age: 'Age', sex: 'Sex', site: 'Body site', stain: 'Stain', media: 'Includes', source: 'Source',
}
const ORDER = ['source', 'region', 'category', 'status', 'fitz', 'age', 'sex', 'site', 'stain', 'media', 'institution']
const SORTS = [{ value: 'newest', label: 'Newest' }, { value: 'oldest', label: 'Oldest' }, { value: 'reviews', label: 'Most reviewed' }]
const display = (key: string, v: string) => (key === 'status' ? STATUS[v as Status]?.label ?? v : key === 'fitz' && v !== 'Not stated' ? `Type ${v}` : v)

type Data = { total: number; sites: number; facets: Facets; cases: CaseSummary[] }

function FilterSheet({ open, onClose, facets, params, toggle, clear, shown }: {
  open: boolean; onClose: () => void; facets: Facets; params: Record<string, string>
  toggle: (k: string, v: string) => void; clear: () => void; shown: number | null
}) {
  const insets = useSafeAreaInsets()
  return (
    <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: C.bgTop }}>
        <View style={st.sheetHead}>
          <Pressable accessibilityRole="button" onPress={clear} hitSlop={10}><T weight="medium" style={{ color: C.accent }}>Clear all</T></Pressable>
          <T weight="medium" style={{ fontSize: 17 }}>Filters</T>
          <Pressable accessibilityRole="button" onPress={onClose} hitSlop={10}><T weight="medium">Done</T></Pressable>
        </View>
        <ScrollView contentContainerStyle={{ padding: 16, gap: 22, paddingBottom: 120 }}>
          {ORDER.filter((k) => facets[k]?.length).map((k) => {
            const selected = k === 'media' ? (params.media ? params.media.split(',') : []) : [params[k] ?? '']
            return (
              <View key={k} style={{ gap: 10 }}>
                <T weight="medium" style={{ fontSize: 15, color: C.ink2 }}>{LABELS[k] ?? k}{k === 'media' ? ' (all selected)' : ''}</T>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {facets[k]!.map((f) => (
                    <Chip key={f.value} label={display(k, f.value)} count={f.count} onGlass radio={k !== 'media'}
                      on={selected.includes(f.value)} onPress={() => toggle(k, f.value)} />
                  ))}
                </View>
              </View>
            )
          })}
        </ScrollView>
        <View style={[st.sheetFoot, { paddingBottom: insets.bottom + 12 }]}>
          <Button title={shown === null ? 'Show cases' : `Show ${shown} ${shown === 1 ? 'case' : 'cases'}`} onPress={onClose} />
        </View>
      </View>
    </Modal>
  )
}

export default function LibraryScreen() {
  const { me } = useSession()
  const [params, setParams] = useState<Record<string, string>>({ sort: 'newest' })
  const [q, setQ] = useState('')
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [sheet, setSheet] = useState(false)

  const load = useCallback(async () => {
    try { setData(await api.cases(params)); setError(null) } catch (e) { setError((e as Error).message) }
  }, [params])

  useEffect(() => { const t = setTimeout(() => setParams((p) => ((p.q ?? '') === q ? p : { ...p, q })), 250); return () => clearTimeout(t) }, [q])
  const userId = me?.id
  useFocusEffect(useCallback(() => { if (userId) load() }, [load, userId]))

  const toggle = (k: string, v: string) => setParams((p) => {
    if (k === 'media') {
      const cur = p.media ? p.media.split(',') : []
      const next = cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v]
      return { ...p, media: next.join(',') }
    }
    return { ...p, [k]: p[k] === v ? '' : v }
  })
  const active = Object.entries(params).filter(([k, v]) => v && k !== 'sort' && k !== 'q')
    .flatMap(([k, v]) => (k === 'media' ? v.split(',').map((m) => [k, m] as const) : [[k, v] as const]))
  const clear = () => setParams((p) => ({ sort: p.sort, q: p.q ?? '' }))

  const header = (
    <View style={{ gap: 14, paddingBottom: 4 }}>
      <View style={{ gap: 4 }}>
        <H1>Case library</H1>
        <T style={{ color: C.ink2 }}>
          {data ? `${data.total} case${data.total === 1 ? '' : 's'} from ${data.sites} site${data.sites === 1 ? '' : 's'}${active.length || params.q ? ` · ${data.cases.length} shown` : ''}` : 'Loading…'}
        </T>
      </View>
      <DailyCard leaders={false} />
      <TextInput value={q} onChangeText={setQ} placeholder="Search diagnosis, history, site…" placeholderTextColor="#857f99"
        accessibilityLabel="Search cases" returnKeyType="search" clearButtonMode="while-editing"
        style={[s.input, { backgroundColor: C.glassStrong, borderRadius: R.pill, paddingHorizontal: 20, borderColor: 'transparent' }]} />
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Filters${active.length ? `, ${active.length} on` : ''}`} onPress={() => setSheet(true)}
          style={({ pressed }) => [st.filterBtn, pressed && { opacity: 0.85 }]}>
          <T weight="medium" style={{ color: '#fff' }}>Filters</T>
          {active.length > 0 && <View style={st.count}><T weight="semi" style={{ fontSize: 12, color: C.ink }}>{active.length}</T></View>}
        </Pressable>
        <View style={{ flex: 1 }}>
          <PickerField compact onGlass label="Sort" value={params.sort} onChange={(v) => setParams((p) => ({ ...p, sort: v }))} options={SORTS} />
        </View>
      </View>
      {active.length > 0 && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {active.map(([k, v]) => (
            <Pressable key={`${k}-${v}`} accessibilityRole="button" accessibilityLabel={`Remove filter ${LABELS[k]}: ${display(k, v)}`} onPress={() => toggle(k, v)} style={st.pill}>
              <T style={{ fontSize: 13, color: C.ink2 }}>{LABELS[k]}: <T weight="medium" style={{ fontSize: 13 }}>{display(k, v)}</T></T>
              <T style={{ fontSize: 14, color: C.muted }}>✕</T>
            </Pressable>
          ))}
          <Pressable accessibilityRole="button" onPress={clear} style={[st.pill, { backgroundColor: 'transparent' }]}>
            <T weight="medium" style={{ fontSize: 13, color: C.accent }}>Clear all</T>
          </Pressable>
        </View>
      )}
      {error && <Alert kind="error">{error}</Alert>}
    </View>
  )

  return (
    <>
      <FlatList
        style={{ flex: 1, backgroundColor: 'transparent' }}
        contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: TAB_BAR_SPACE }}
        data={data?.cases ?? []}
        keyExtractor={(c) => c.id}
        renderItem={({ item }) => <CaseCard c={item} />}
        ListHeaderComponent={header}
        ListEmptyComponent={data ? <T style={{ textAlign: 'center', color: C.ink2, padding: 32 }}>No cases match these filters.</T> : undefined}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false) }} />}
      />
      <FilterSheet open={sheet} onClose={() => setSheet(false)} facets={data?.facets ?? {}} params={params} toggle={toggle} clear={clear} shown={data ? data.cases.length : null} />
    </>
  )
}

const st = StyleSheet.create({
  filterBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.ink, borderRadius: R.pill, paddingHorizontal: 20, minHeight: 50 },
  count: { backgroundColor: C.white, borderRadius: 999, minWidth: 22, height: 22, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.glassStrong, borderRadius: R.pill, paddingHorizontal: 12, minHeight: 34 },
  sheetHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: C.line },
  sheetFoot: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 12, backgroundColor: 'rgba(239,235,245,0.95)' },
})
