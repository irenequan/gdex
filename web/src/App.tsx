import { Link, Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { initials } from './api'
import { Wordmark } from './components/Logo'
import { SessionProvider, useSession } from './session'
import CasePage from './pages/CasePage'
import ForumPage from './pages/ForumPage'
import ForumPostPage from './pages/ForumPostPage'
import LibraryPage from './pages/LibraryPage'
import ProfilePage from './pages/ProfilePage'
import ReviewQueuePage from './pages/ReviewQueuePage'
import SubmitPage from './pages/SubmitPage'
import WelcomePage, { CreateProfilePage, NewPasswordPage } from './pages/WelcomePage'

function Header() {
  const { me } = useSession()
  const { pathname } = useLocation()
  const onCase = pathname.startsWith('/cases/')
  return (
    <header className="topbar">
      <div className="topbar-inner">
        <Link to="/library" className="brand" aria-label="GDEx, Global Dermatology Exchange, home">
          <Wordmark size={26} />
        </Link>
        <nav aria-label="Main" className="mainnav">
          <NavLink to="/library">Case library</NavLink>
          <NavLink to="/review" className={({ isActive }) => (isActive || onCase ? 'active' : '')}>Review</NavLink>
          <NavLink to="/forum">Forum</NavLink>
          <NavLink to="/submit" className={({ isActive }) => `cta${isActive ? ' active' : ''}`}>Submit a case</NavLink>
        </nav>
        {me && (
          <NavLink to="/profile" className="me-chip" aria-label={`Your profile, ${me.tokens} tokens`}>
            <span className="avatar" aria-hidden="true">{initials(me.name)}</span>
            <span className="stack" style={{ gap: 0 }}>
              <span style={{ fontSize: 14, fontWeight: 500 }}>{me.name}</span>
              <span className="tok">{me.tokens} tokens</span>
            </span>
          </NavLink>
        )}
      </div>
    </header>
  )
}

function Shell() {
  const { me, status, error, recovering } = useSession()
  if (status === 'loading') return null
  if (recovering) return <NewPasswordPage />
  if (status === 'signedOut') return <WelcomePage />
  if (status === 'needsProfile') return <CreateProfilePage />
  if (!me) return <main className="page"><div className="alert error" role="alert">{error ?? 'Something went wrong. Reload the page.'}</div></main>
  return (
    <>
      <Header />
      <Routes>
        {/* key on user id so pages refetch with the new identity */}
        <Route path="/library" element={<LibraryPage key={me.id} />} />
        <Route path="/submit" element={<SubmitPage key={me.id} />} />
        <Route path="/review" element={<ReviewQueuePage key={me.id} />} />
        <Route path="/cases/:id" element={<CasePage key={me.id} />} />
        <Route path="/forum" element={<ForumPage key={me.id} />} />
        <Route path="/forum/:id" element={<ForumPostPage key={me.id} />} />
        <Route path="/profile" element={<ProfilePage key={me.id} />} />
        <Route path="*" element={<Navigate to="/library" replace />} />
      </Routes>
    </>
  )
}

export default function App() {
  return (
    <SessionProvider>
      <Shell />
    </SessionProvider>
  )
}
