/**
 * The signed-in account, and saved gyms.
 *
 * GymGO needs an account: `gate` says whether to show the app or the
 * sign-in screen. The server holds the saved gyms, so they follow you
 * between the phone and the PC. A copy stays on the device so the list
 * still shows when the server can't be reached, and a change made then is
 * sent when it's back (lib/savedGyms.ts).
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { forgetWaiting } from './outbox';
import { api, ApiError, OfflineError, setTokenSource, type Account, type SignInProvider } from './api';
import { forgetChanges, loadSaved, noteChange, othersWaiting, savedCopyKept, settleChange, storeSaved, syncSaved } from './savedGyms';
import { ACCOUNT_OPTIONAL } from './accountRule';
import { LIMITED } from './limited';
import { loadFace, loadToken, noteSignedIn, signedInBefore, storeFace, storeToken, type Face } from './session';

export type AccountState = 'loading' | 'signed_out' | 'signed_in' | 'unreachable';

export function useAccount() {
  const [state, setState] = useState<AccountState>('loading');
  const [account, setAccount] = useState<Account | null>(null);
  const [saved, setSaved] = useState<string[]>([]);
  // Whether the list is known: a copy kept on this device, or one this session has set (from the server, or a change here).
  const [savedKnown, setSavedKnown] = useState(false);
  const savedNow = useRef<string[]>([]);
  const token = useRef<string | null>(null);
  // Every request reads the token from here (lib/api.ts), so none goes without it.
  useEffect(() => setTokenSource(() => token.current), []);
  /** Whether this device had a sign-in kept: null until read. */
  const [remembered, setRemembered] = useState<boolean | null>(null);
  /** No one has signed in on this device yet. */
  const [newcomer, setNewcomer] = useState(false);
  // Your name and picture as last seen: shown while the server is away (and
  // while it's first asked), rather than a blank profile icon.
  const [face, setFace] = useState<Face | null>(null);
  useEffect(() => {
    void loadFace().then((kept) => setFace((now) => now ?? kept));
  }, []);
  useEffect(() => {
    if (account) {
      const next = { displayName: account.displayName, avatarUrl: account.avatarUrl ?? null };
      setFace(next);
      void storeFace(next);
    } else if (state === 'signed_out' && !LIMITED) {
      setFace(null);
      void storeFace(null);
    }
  }, [account, state]);

  const putSaved = useCallback((ids: string[]) => {
    savedNow.current = ids;
    setSaved(ids);
    setSavedKnown(true);
    storeSaved(ids);
  }, []);

  /** The account's list, after sending it the changes made here. Kept as it is when the server can't be reached. */
  const syncList = useCallback(
    async (auth: string) => {
      try {
        const ids = await syncSaved(auth);
        if (token.current === auth) putSaved(ids);
      } catch {
        // Offline, or the server's having trouble: the copy here stands, and its changes wait.
      }
    },
    [putSaved],
  );

  const adopt = useCallback(
    async (newToken: string, newAccount: Account) => {
      token.current = newToken;
      await storeToken(newToken);
      setNewcomer(false);
      void noteSignedIn();
      setAccount(newAccount);
      setState('signed_in');
      await syncList(newToken);
    },
    [syncList],
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const local = await loadSaved();
      const kept = await savedCopyKept();
      if (!cancelled) {
        savedNow.current = local;
        setSaved(local);
        setSavedKnown(kept);
      }
      // The limited version has no accounts: a sign-in kept from the full one waits, untouched, until the
      // full version is back (the website that picks its version, lib/website.ts).
      const stored = LIMITED ? null : await loadToken();
      const before = stored ? true : await signedInBefore();
      if (!cancelled) {
        setRemembered(Boolean(stored));
        setNewcomer(!before);
      }
      if (!stored) {
        if (!cancelled) setState('signed_out');
        return;
      }
      // Used at once (the app opens signed in while the server confirms it).
      token.current = stored;
      try {
        const { account: me } = await api.me(stored);
        if (!cancelled) await adopt(stored, me);
      } catch (error) {
        if (cancelled) return;
        if (error instanceof ApiError && error.status === 401) {
          token.current = null;
          await storeToken(null);
          setState('signed_out');
        } else {
          // Signed in, but the server is away: keep the token for later.
          token.current = stored;
          setState('unreachable');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [adopt]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const result = await api.signIn({ email, password });
      await adopt(result.token, result.account);
    },
    [adopt],
  );

  const signUp = useCallback(
    async (displayName: string, email: string, password: string, birthMonth: string) => {
      // Only offered once the terms box is ticked (sign-in.tsx).
      const result = await api.signUp({ displayName, email, password, birthMonth, acceptTerms: true });
      await adopt(result.token, result.account);
    },
    [adopt],
  );

  /** Signs in with a Google or Apple ID token; the first time, that makes the account. Returns whether it was new. */
  const signInWith = useCallback(
    async (provider: SignInProvider, idToken: string, nonce: string | null, name?: string | null, birthMonth?: string) => {
      // The answer to the age question when a new account is being made (see
      // ageGate.ts), asked with the terms box, which has to be ticked to send it.
      const result = await api.signInWith(provider, { idToken, nonce, name, ...(birthMonth ? { birthMonth, acceptTerms: true as const } : {}) });
      await adopt(result.token, result.account);
      return result.created;
    },
    [adopt],
  );

  /**
   * Signed in, but the server was away: try again (it's back, or the phone
   * is on the right Wi-Fi now). A 401 means the sign-in has ended meanwhile.
   */
  const reconnect = useCallback(async () => {
    const stored = token.current;
    if (!stored) return;
    try {
      const { account: me } = await api.me(stored);
      await adopt(stored, me);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        token.current = null;
        await storeToken(null);
        setAccount(null);
        setState('signed_out');
      }
    }
  }, [adopt]);

  const refreshAccount = useCallback(async () => {
    const current = token.current;
    if (!current) return;
    const { account: me } = await api.me(current);
    setAccount(me);
  }, []);

  const accountId = useRef<string | null>(null);
  accountId.current = account?.id ?? null;
  const signOut = useCallback(async () => {
    const current = token.current;
    token.current = null;
    forgetChanges();
    if (current) await forgetWaiting(current, accountId.current);
    await storeToken(null);
    setAccount(null);
    setState('signed_out');
    if (current) await api.signOut(current).catch(() => undefined);
  }, []);

  const deleteAccount = useCallback(async () => {
    const current = token.current;
    if (!current) return;
    await api.deleteAccount(current);
    token.current = null;
    forgetChanges();
    await forgetWaiting(current, accountId.current);
    await storeToken(null);
    setAccount(null);
    setState('signed_out');
    putSaved([]);
  }, [putSaved]);

  const rename = useCallback(async (displayName: string) => {
    const current = token.current;
    if (!current) return;
    const result = await api.rename(current, displayName);
    setAccount(result.account);
  }, []);

  /** Agree to the terms as they are now, after they've changed. */
  const agreeToTerms = useCallback(async (version: string) => {
    const current = token.current;
    if (!current) return;
    const result = await api.agreeToTerms(current, version);
    setAccount(result.account);
  }, []);

  /** A new profile picture (base64 JPEG), or none. */
  const setAvatar = useCallback(async (data: string | null) => {
    const current = token.current;
    if (!current) return;
    const result = data === null ? await api.removeAvatar(current) : await api.setAvatar(current, data);
    setAccount(result.account);
  }, []);

  /** Changes the password; any other device signed in as you is signed out. */
  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    const current = token.current;
    if (!current) return;
    await api.changePassword(current, { currentPassword, newPassword });
  }, []);

  const toggleSave = useCallback(
    (gymId: string) => {
      const adding = !savedNow.current.includes(gymId);
      putSaved(adding ? [...savedNow.current, gymId] : savedNow.current.filter((id) => id !== gymId));
      const version = noteChange(gymId, adding ? 'save' : 'unsave');
      const auth = token.current;
      if (!auth) return;
      (adding ? api.save(auth, gymId) : api.unsave(auth, gymId)).then(
        () => {
          settleChange(gymId, version);
          // The server's there: send anything else that waited for it.
          if (othersWaiting(gymId)) void syncList(auth);
        },
        (error: unknown) => {
          // Offline: it waits, and goes when the server's back. Refused: put it back.
          if (error instanceof OfflineError) return;
          if (settleChange(gymId, version)) putSaved(adding ? savedNow.current.filter((id) => id !== gymId) : [...savedNow.current, gymId]);
        },
      );
    },
    [putSaved, syncList],
  );

  // The same object while nothing in it changes: the app hands it to most of its screens and memoised parts, and a
  // new one each time the app's state moved (a gym opened, a filter) drew all of them again.
  const currentToken = token.current;
  return useMemo(
    () => ({
        state,
        /**
         * Who to show as signed in: your account, or while the server is away
         * (or still being asked) your name and picture as last seen. For display
         * only; what you can do still goes by `account`.
         */
        face: account ?? (state === 'unreachable' || state === 'loading' ? face : null),
        /**
         * Whether to show the app, which needs an account: 'wait' for the moment
         * this device's sign-in is read, 'in' with an account (or one being
         * confirmed, or while the server is away), 'out' without one. Where an
         * account is optional (lib/accountRule.ts), 'in' with or without one, but
         * still once this device's sign-in has been read, as everything the app
         * asks the server goes with it: 'in' at once, the website asked for its
         * gyms, Google's details for a gym and its members' sections before
         * then, signed in, and was refused ("Sign in first") until it tried
         * again 20 seconds later. At once on the limited version: it has no
         * server, and no sign-in to read.
         */
        gate: (state === 'signed_in' || state === 'unreachable' || (state === 'loading' && remembered) || (ACCOUNT_OPTIONAL && (LIMITED || state !== 'loading'))
          ? 'in'
          : state === 'loading'
            ? 'wait'
            : 'out') as
          | 'wait'
          | 'in'
          | 'out',
        account,
        /** No one has signed in on this device yet: the sign-in screen opens on Create account. */
        newcomer,
        /** Set while signed in, and still while the server is away ('unreachable'): you haven't been signed out. */
        token: currentToken,
        saved,
        /** Whether `saved` is known: false when this device keeps no copy and the server hasn't been reached. */
        savedKnown,
        signIn,
        signUp,
        signInWith,
        reconnect,
        refreshAccount,
        signOut,
        deleteAccount,
        rename,
        agreeToTerms,
        setAvatar,
        changePassword,
        toggleSave,
    }),
    [state, face, remembered, account, newcomer, currentToken, saved, savedKnown, signIn, signUp, signInWith, reconnect, refreshAccount, signOut, deleteAccount, rename, agreeToTerms, setAvatar, changePassword, toggleSave],
  );
}

export type AccountApi = ReturnType<typeof useAccount>;
/**
 * Who you are, all a gym's member sections ask of the account (its photos, prices, reviews…): handed this much, they
 * aren't drawn again when only your saved gyms change (the gym page's Save button).
 */
export type AccountWho = Pick<AccountApi, 'state' | 'token' | 'account'>;
