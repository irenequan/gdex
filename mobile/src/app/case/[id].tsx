import { useLocalSearchParams } from 'expo-router'
import CaseDetailView from '@/components/CaseDetailView'
import { useSession } from '@/lib/session'

export default function CaseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { me } = useSession()
  return <CaseDetailView key={`${id}-${me?.id}`} id={id} underHeader />
}
