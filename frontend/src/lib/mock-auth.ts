/**
 * Demo admin account for mock mode ONLY.
 *
 * `DEMO_ADMIN` must never be reachable in a build that talks to the real
 * backend: every caller checks `USE_MOCK` first, and no real credential is
 * ever stored here.
 */
export const DEMO_ADMIN = {
  email: 'admin@neo.demo',
  password: 'NeoDemo#2026',
  name: 'Demo Admin',
} as const

const SESSION_KEY = 'neo-mock-session'

export interface MockSession {
  email: string
  name: string
  startedAt: string
}

/** In-memory copy of the mock session (survives navigation, not reload). */
let memorySession: MockSession | null = null

export function readMockSession(): MockSession | null {
  if (memorySession) return memorySession
  try {
    const raw = sessionStorage.getItem(SESSION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<MockSession>
    if (typeof parsed.email !== 'string' || typeof parsed.name !== 'string') {
      return null
    }
    memorySession = {
      email: parsed.email,
      name: parsed.name,
      startedAt: parsed.startedAt ?? new Date().toISOString(),
    }
    return memorySession
  } catch {
    return null
  }
}

function persist(session: MockSession | null) {
  memorySession = session
  try {
    if (session) sessionStorage.setItem(SESSION_KEY, JSON.stringify(session))
    else sessionStorage.removeItem(SESSION_KEY)
  } catch {
    // storage unavailable: keep the in-memory copy only
  }
}

export function createMockSession(): MockSession {
  const session: MockSession = {
    email: DEMO_ADMIN.email,
    name: DEMO_ADMIN.name,
    startedAt: new Date().toISOString(),
  }
  persist(session)
  return session
}

export function clearMockSession(): void {
  persist(null)
}

export function isDemoCredentials(email: string, password: string): boolean {
  return email.trim().toLowerCase() === DEMO_ADMIN.email && password === DEMO_ADMIN.password
}

export function resetMockSessionForTests(): void {
  memorySession = null
  try {
    sessionStorage.removeItem(SESSION_KEY)
  } catch {
    // ignore
  }
}
