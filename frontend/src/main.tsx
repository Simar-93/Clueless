import { createClient } from '@supabase/supabase-js'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import '@fontsource-variable/caveat'
import '@fontsource-variable/quicksand'
import '@fontsource-variable/nunito'
import { createOutfitRepository } from './data/outfitRepository'
import { App } from './shell/App'
import { createAuth } from './shell/auth'
import { removeBackground } from './images/remove-background'
import { createWardrobeRepository } from './wardrobe/repository'
import './shell/shell.css'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

const client = url && key ? createClient(url, key) : null

const router = client && url && key ? createBrowserRouter([{
  path: '*',
  element: <App auth={createAuth(client)} createRepository={(userId) => createWardrobeRepository(client, userId)}
    removeBackground={removeBackground} outfits={createOutfitRepository(async <T,>(path: string, init?: RequestInit): Promise<T> => {
      const { data, error } = await client.auth.getSession()
      if (error || !data.session) throw new Error('Sign in to access your outfits.')
      const headers = new Headers(init?.headers)
      headers.set('apikey', key)
      headers.set('Authorization', 'Bearer ' + data.session.access_token)
      const response = await fetch(url.replace(/\/$/, '') + '/rest/v1/' + path, { ...init, headers })
      if (!response.ok) throw new Error('Outfit request failed (' + response.status + ').')
      return response.status === 204 ? undefined as T : await response.json() as T
    })} />,
}]) : null

createRoot(document.getElementById('root')!).render(
  router ? (
    <RouterProvider router={router} />
  ) : (
    <main className="centered">
      <h1>Wardrobe setup required</h1>
      <p>Configure Supabase using the frontend setup guide.</p>
    </main>
  ),
)
