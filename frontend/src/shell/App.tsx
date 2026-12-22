import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import type { OutfitRepository } from '../contracts/outfits'
import type { RemoveBackground } from '../contracts/wardrobe'
import type { ClosetRepository } from '../wardrobe/repository'
import { Closet, Home } from '../wardrobe/screens'
import { routes } from '../contracts/routes'
import type { Account, Auth } from './auth'

const OutfitRoute = lazy(() => import('../outfits/screens').then(module => ({ default: module.OutfitRoute })))
const SavedOutfits = lazy(() => import('../outfits/screens').then(module => ({ default: module.SavedOutfits })))

const tabs = [
  [routes.home, 'Home'],
  [routes.closet, 'Closet'],
  [routes.createOutfit, 'Create outfit'],
  [routes.savedOutfits, 'Saved outfits'],
  [routes.profile, 'Profile'],
] as const

interface AppProps {
  auth: Auth
  outfits: OutfitRepository
  createRepository: (userId: string) => ClosetRepository
  removeBackground?: RemoveBackground
}

export function App({ auth, outfits, createRepository, removeBackground }: AppProps) {
  const [account, setAccount] = useState<Account | null>()
  useEffect(() => auth.observe(setAccount), [auth])

  if (account === undefined) return <main className="centered"><p role="status">Checking your session…</p></main>

  return (
    <Routes>
      <Route path={routes.login} element={account ? <Navigate to={routes.home} replace /> : <Login auth={auth} />} />
      <Route path="*" element={account
        ? <Wardrobe key={account.id} account={account} auth={auth} outfits={outfits} createRepository={createRepository} removeBackground={removeBackground} />
        : <Navigate to={routes.login} replace />} />
    </Routes>
  )
}

function Login({ auth }: { auth: Auth }) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    setError(false)
    setPending(true)
    try {
      await auth.signIn(String(fields.get('email')).trim(), String(fields.get('password')))
    } catch {
      setError(true)
    } finally {
      setPending(false)
    }
  }

  return (
    <main className="login">
      <div className="login-card">
        <p className="wordmark">Clueless</p>
        <h1>Sign in to your wardrobe</h1>
        <form onSubmit={submit}>
          <label>Email <input name="email" type="email" autoComplete="username" required /></label>
          <label>Password <input name="password" type="password" autoComplete="current-password" required /></label>
          {error && <p role="alert">Sign-in failed. Check your details and try again.</p>}
          <button className="primary" disabled={pending}>{pending ? 'Signing in…' : 'Sign in'}</button>
        </form>
      </div>
    </main>
  )
}

function Wardrobe({ account, auth, outfits, createRepository, removeBackground }: AppProps & { account: Account }) {
  const repository = useMemo(() => createRepository(account.id), [account.id, createRepository])
  const { pathname } = useLocation()
  const main = useRef<HTMLElement>(null)

  useEffect(() => main.current?.focus(), [pathname])

  return (
    <>
      <a className="skip-link" href="#wardrobe-content">Skip to content</a>
      <header className="masthead">
        <div className="masthead-content">
          <Link className="wordmark" to={routes.home}>Clueless</Link>
          <nav aria-label="Wardrobe">
            {tabs.map(([path, label]) => (
              <NavLink key={path} to={path} end>{label}</NavLink>
            ))}
          </nav>
        </div>
      </header>
      <main id="wardrobe-content" className="workspace" tabIndex={-1} ref={main}>
        <Suspense fallback={<p role="status">Loading outfits…</p>}>
          <Routes>
            <Route path={routes.home} element={<Home name={account.displayName} repository={repository} />} />
            <Route path={routes.closet} element={<Closet repository={repository} removeBackground={removeBackground} />} />
            <Route path={routes.createOutfit} element={<OutfitRoute outfits={outfits} wardrobe={repository} />} />
            <Route path={routes.editOutfit} element={<OutfitRoute outfits={outfits} wardrobe={repository} />} />
            <Route path={routes.savedOutfits} element={<SavedOutfits outfits={outfits} wardrobe={repository} />} />
            <Route path={routes.profile} element={<Profile account={account} auth={auth} />} />
            <Route path="*" element={<Navigate to={routes.home} replace />} />
          </Routes>
        </Suspense>
      </main>
    </>
  )
}

function Profile({ account, auth }: { account: Account; auth: Auth }) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState(false)
  async function signOut() {
    setPending(true)
    setError(false)
    try {
      await auth.signOut()
    } catch {
      setError(true)
    } finally {
      setPending(false)
    }
  }

  return (
    <>
      <h1>Profile</h1>
      <dl>
        {account.displayName && <><dt>Name</dt><dd>{account.displayName}</dd></>}
        <dt>Email</dt><dd>{account.email}</dd>
      </dl>
      {error && <p role="alert">Sign-out failed. Try again.</p>}
      <button className="primary" onClick={signOut} disabled={pending}>{pending ? 'Signing out…' : 'Sign out'}</button>
    </>
  )
}
