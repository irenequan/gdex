import { useParams } from 'react-router-dom'
import CaseView from '../components/CaseView'

export default function CasePage() {
  const { id } = useParams()
  return <CaseView id={id!} />
}
