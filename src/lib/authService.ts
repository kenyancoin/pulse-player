import type { UserProfile } from '@/types/media';

const ACCOUNTS_KEY = 'pulse-accounts-v1';
const SESSION_KEY = 'pulse-active-user-v1';

interface StoredAccount {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  createdAt: number;
}

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

async function hashPassword(email: string, password: string): Promise<string> {
  const data = new TextEncoder().encode(`${email.toLowerCase().trim()}::${password}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function getLocalAccounts(): StoredAccount[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    return raw ? (JSON.parse(raw) as StoredAccount[]) : [];
  } catch {
    return [];
  }
}

export function getSavedSessionUser(): UserProfile | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as UserProfile) : null;
  } catch {
    return null;
  }
}

function saveSessionUser(user: UserProfile | null) {
  if (!user) localStorage.removeItem(SESSION_KEY);
  else localStorage.setItem(SESSION_KEY, JSON.stringify(user));
}

export async function signUpUser(
  name: string,
  email: string,
  password: string
): Promise<{ user?: UserProfile; error?: string }> {
  const cleanEmail = email.trim().toLowerCase();
  const cleanName = name.trim();

  if (cleanName.length < 2) return { error: 'Display name must be at least 2 characters.' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) return { error: 'Please enter a valid email address.' };
  if (password.length < 6) return { error: 'Password must be at least 6 characters.' };

  if (SUPABASE_URL && SUPABASE_KEY) {
    try {
      const res = await fetch(`${SUPABASE_URL}/auth/v1/signup`, {
        method: 'POST',
        headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, password, data: { display_name: cleanName } }),
      });
      const json = (await res.json()) as { user?: { id: string }; msg?: string; error_description?: string };
      if (!res.ok || !json.user) return { error: json.error_description || json.msg || 'Cloud sign up failed.' };
      const user: UserProfile = { id: json.user.id, name: cleanName, email: cleanEmail, mode: 'cloud', createdAt: Date.now() };
      saveSessionUser(user);
      return { user };
    } catch {
      return { error: 'Could not reach cloud auth server.' };
    }
  }

  const accounts = getLocalAccounts();
  if (accounts.some((a) => a.email === cleanEmail)) {
    return { error: 'An account with that email already exists. Try signing in.' };
  }

  const passwordHash = await hashPassword(cleanEmail, password);
  const newAcc: StoredAccount = {
    id: crypto.randomUUID(),
    name: cleanName,
    email: cleanEmail,
    passwordHash,
    createdAt: Date.now(),
  };

  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify([...accounts, newAcc]));
  const user: UserProfile = { id: newAcc.id, name: newAcc.name, email: newAcc.email, mode: 'local', createdAt: newAcc.createdAt };
  saveSessionUser(user);
  return { user };
}

export async function signInUser(
  email: string,
  password: string
): Promise<{ user?: UserProfile; error?: string }> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !password) return { error: 'Enter your email and password.' };

  if (SUPABASE_URL && SUPABASE_KEY) {
    try {
      const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
        method: 'POST',
        headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, password }),
      });
      const json = (await res.json()) as {
        user?: { id: string; user_metadata?: { display_name?: string } };
        error_description?: string;
      };
      if (!res.ok || !json.user) return { error: json.error_description || 'Invalid email or password.' };
      const user: UserProfile = {
        id: json.user.id,
        name: json.user.user_metadata?.display_name || cleanEmail.split('@')[0],
        email: cleanEmail,
        mode: 'cloud',
        createdAt: Date.now(),
      };
      saveSessionUser(user);
      return { user };
    } catch {
      return { error: 'Could not reach cloud auth server.' };
    }
  }

  const accounts = getLocalAccounts();
  const found = accounts.find((a) => a.email === cleanEmail);
  if (!found) return { error: 'No account found for that email.' };

  const hash = await hashPassword(cleanEmail, password);
  if (hash !== found.passwordHash) return { error: 'Incorrect password.' };

  const user: UserProfile = { id: found.id, name: found.name, email: found.email, mode: 'local', createdAt: found.createdAt };
  saveSessionUser(user);
  return { user };
}

export function signOutUser() {
  saveSessionUser(null);
}