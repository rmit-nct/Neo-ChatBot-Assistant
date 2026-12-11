import type { Session } from '@supabase/supabase-js'
import { useEffect, useSyncExternalStore } from 'react'
import {
  clearMockSession,
  createMockSession,
  isDemoCredentials,
  readMockSession,
} from '@/lib/mock-auth'
import { supabase, USE_MOCK } from '@/lib/supabase'

export interface AuthState {
  /** A minimal session shape; the real Supabase session is passed through. */
  session: Session | null
  loading: boolean
  adminEmail: string | null
  adminName: string | null
}

const INITIAL: AuthState = {
  session: null,
  loading: true,
  adminEmail: null,
  adminName: null,
}

let state: AuthState = INITIAL
const listeners = new Set<() => void>()

function emit(next: AuthState) {
  state = next
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function getSnapshot() {
  return state
}

let started = false

function start() {
  if (started) return
  started = true

  if (USE_MOCK) {
    const session = readMockSession()
    emit({
      session: session ? mockSessionAsSupabase(session.email) : null,
      loading: false,
      adminEmail: session?.email ?? null,
      adminName: session?.name ?? null,
    })
    return
  }

  supabase.auth.getSession().then(({ data }) => {
    emit({
      session: data.session,
      loading: false,
      adminEmail: data.session?.user.email ?? null,
      adminName: readName(data.session),
    })
  })
  supabase.auth.onAuthStateChange((_event, session) => {
    emit({
      session,
      loading: false,
      adminEmail: session?.user.email ?? null,
      adminName: readName(session),
    })
  })
}

function readName(session: Session | null): string | null {
  const meta = session?.user.user_metadata as Record<string, unknown> | undefined
  const name = meta?.name ?? meta?.full_name
  return typeof name === 'string' ? name : null
}

/** Mock sessions are plain objects, never real tokens. */
function mockSessionAsSupabase(email: string): Session {
  return { user: { email } } as unknown as Session
}

/** Tracks the Supabase session (or the mock session in mock mode). */
export function useSession(): AuthState {
  useEffect(start, [])
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

export interface SignInResult {
  error: { message: string } | null
}

export async function signIn(email: string, password: string): Promise<SignInResult> {
  if (USE_MOCK) {
    if (!isDemoCredentials(email, password)) {
      return { error: { message: 'Invalid login credentials' } }
    }
    const session = createMockSession()
    emit({
      session: mockSessionAsSupabase(session.email),
      loading: false,
      adminEmail: session.email,
      adminName: session.name,
    })
    return { error: null }
  }
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  return { error: error ? { message: error.message } : null }
}

export async function signOut(): Promise<void> {
  if (USE_MOCK) {
    clearMockSession()
    emit({ ...INITIAL, loading: false })
    return
  }
  await supabase.auth.signOut()
  emit({ ...INITIAL, loading: false })
}

/** Test-only: reset the module-level session store. */
export function resetSessionForTests(): void {
  state = INITIAL
  started = false
}
