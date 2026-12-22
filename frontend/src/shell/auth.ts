import type { SupabaseClient } from '@supabase/supabase-js'

export interface Account {
  id: string
  email: string
  displayName: string
}

export interface Auth {
  observe(onChange: (account: Account | null) => void): () => void
  signIn(email: string, password: string): Promise<void>
  signOut(): Promise<void>
}

export function createAuth(client: SupabaseClient): Auth {
  return {
    observe(onChange) {
      let currentId: string | undefined
      let generation = 0
      const { data } = client.auth.onAuthStateChange((_event, session) => {
        const user = session?.user
        if (!user) {
          currentId = undefined
          generation += 1
          onChange(null)
          return
        }

        if (currentId === user.id) return
        currentId = user.id
        const requestGeneration = ++generation
        const account = { id: user.id, email: user.email ?? '', displayName: '' }
        onChange(account)

        // Run the database request outside the Supabase Auth callback.
        setTimeout(async () => {
          if (requestGeneration !== generation) return
          try {
            const { data: profile } = await client.from('profiles')
              .select('display_name')
              .eq('id', user.id)
              .maybeSingle()
            if (requestGeneration === generation && typeof profile?.display_name === 'string') {
              onChange({ ...account, displayName: profile.display_name.trim() })
            }
          } catch {
            // Keep the session usable while the profile is unavailable.
          }
        }, 0)
      })
      return () => {
        generation += 1
        data.subscription.unsubscribe()
      }
    },
    async signIn(email, password) {
      const { error } = await client.auth.signInWithPassword({ email, password })
      if (error) throw error
    },
    async signOut() {
      const { error } = await client.auth.signOut({ scope: 'local' })
      if (error) throw error
    },
  }
}
