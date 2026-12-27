/**
 * Browser-safe Firebase Web SDK initializer with explicit firestoreDatabaseId,
 * guarded startup connection check, Google Sign-In popup, and structured
 * Firestore error reporting. Remains completely inert in headless Node tests.
 */

export const OperationType = Object.freeze({
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write',
});

let _state = {
  initialized: false,
  available: false,
  app: null,
  auth: null,
  db: null,
  googleProvider: null,
  config: null,
  initPromise: null,
  connectionTested: false,
};

export function handleFirestoreError(error, operationType, path = null) {
  const user = _state.auth?.currentUser || null;
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType: operationType || OperationType.WRITE,
    path,
    authInfo: {
      userId: user?.uid || null,
      email: user?.email || null,
      emailVerified: Boolean(user?.emailVerified),
      isAnonymous: Boolean(user?.isAnonymous),
      tenantId: user?.tenantId || null,
      providerInfo: Array.isArray(user?.providerData)
        ? user.providerData.map((p) => ({ providerId: p.providerId || null, email: p.email || null }))
        : [],
    },
  };
  if (typeof console !== 'undefined' && typeof console.error === 'function') {
    console.error('Firestore Error: ', JSON.stringify(errInfo));
  }
  throw new Error(JSON.stringify(errInfo));
}

function isInIframe() {
  try {
    return typeof window !== 'undefined' && window.self !== window.top;
  } catch {
    return true;
  }
}

export function createFirestoreDb(fsMod, app, databaseId) {
  const settings = isInIframe()
    ? { experimentalForceLongPolling: true }
    : { experimentalAutoDetectLongPolling: true };
  if (typeof fsMod?.initializeFirestore === 'function') {
    try {
      return fsMod.initializeFirestore(app, settings, databaseId);
    } catch {
      // Fallback when Firestore was already initialized for this app/database.
    }
  }
  return fsMod.getFirestore(app, databaseId);
}

export async function ensureFirebase() {
  if (_state.initialized) return _state;
  if (typeof window === 'undefined') {
    _state.initialized = true;
    _state.available = false;
    return _state;
  }
  if (_state.initPromise) return _state.initPromise;

  _state.initPromise = (async () => {
    try {
      const [appMod, authMod, fsMod, cfgMod] = await Promise.all([
        import('firebase/app'),
        import('firebase/auth'),
        import('firebase/firestore'),
        import('../../firebase-applet-config.json'),
      ]);
      const cfg = cfgMod.default || cfgMod;
      if (!cfg || !cfg.projectId || !cfg.apiKey || !cfg.firestoreDatabaseId) {
        _state.initialized = true;
        _state.available = false;
        return _state;
      }
      const app = appMod.getApps().length ? appMod.getApp() : appMod.initializeApp(cfg);
      const auth = authMod.getAuth(app);
      // Explicit database ID is mandatory for Enterprise Firestore instances;
      // force long polling in preview iframes where WebChannel streams stall.
      const db = createFirestoreDb(fsMod, app, cfg.firestoreDatabaseId);
      const googleProvider = new authMod.GoogleAuthProvider();
      _state = {
        ..._state,
        initialized: true,
        available: true,
        app,
        auth,
        db,
        googleProvider,
        config: cfg,
      };
      if (!_state.connectionTested) {
        _state.connectionTested = true;
        if (typeof navigator === 'undefined' || navigator.onLine !== false) {
          testConnection(fsMod).catch(() => {});
        }
      }
    } catch (err) {
      if (typeof console !== 'undefined' && typeof console.warn === 'function') {
        console.warn('Firebase unavailable; continuing in offline local-save mode:', err?.message || err);
      }
      _state.initialized = true;
      _state.available = false;
    }
    return _state;
  })();

  return _state.initPromise;
}

export async function testConnection(fsMod = null) {
  if (typeof window === 'undefined' || !_state.db) return false;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
  try {
    const fs = fsMod || await import('firebase/firestore');
    await fs.getDocFromServer(fs.doc(_state.db, 'test', 'connection'));
    return true;
  } catch (error) {
    const code = error && typeof error === 'object' ? error.code : '';
    const message = error instanceof Error ? error.message : String(error || '');
    // Default-deny rules on test/connection confirm the backend is reachable.
    if (code === 'permission-denied') return true;
    if (
      (code === 'unavailable' || message.includes('the client is offline')) &&
      typeof console !== 'undefined' &&
      typeof console.warn === 'function'
    ) {
      console.warn('Firestore backend unreachable; continuing in offline local-save mode.');
    }
    return false;
  }
}

export async function signInWithGoogle() {
  const st = await ensureFirebase();
  if (!st.available || !st.auth || !st.googleProvider) {
    throw new Error('Cloud sync is currently unavailable offline.');
  }
  const authMod = await import('firebase/auth');
  const cred = await authMod.signInWithPopup(st.auth, st.googleProvider);
  return cred.user;
}

export async function signOutCloud() {
  const st = await ensureFirebase();
  if (!st.available || !st.auth) return;
  const authMod = await import('firebase/auth');
  await authMod.signOut(st.auth);
}

export async function subscribeAuthState(callback) {
  if (typeof window === 'undefined' || typeof callback !== 'function') return () => {};
  const st = await ensureFirebase();
  if (!st.available || !st.auth) {
    callback(null);
    return () => {};
  }
  const authMod = await import('firebase/auth');
  return authMod.onAuthStateChanged(st.auth, callback);
}

export function getFirebaseState() {
  return _state;
}
