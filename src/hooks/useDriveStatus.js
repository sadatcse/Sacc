'use client';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { apiSecure } from '@/lib/api-client';

// Admin pages: is Google Drive connected? One request is shared by every component on the page (kept 60 s).
let shared = null;
let sharedAt = 0;

function load(force) {
  if (force || !shared || Date.now() - sharedAt > 60_000) {
    sharedAt = Date.now();
    shared = apiSecure.get('/drive').then(
      (res) => res.data.data,
      () => ({ connected: false })
    );
  }
  return shared;
}

// `enabled: false` skips the request (components that only sometimes offer Drive)
export default function useDriveStatus({ enabled = true } = {}) {
  const [state, setState] = useState({ loading: enabled, connected: false });
  useEffect(() => {
    if (!enabled) return undefined;
    let alive = true;
    load().then((data) => alive && setState({ loading: false, ...data }));
    return () => {
      alive = false;
    };
  }, [enabled]);
  const refresh = useCallback(() => load(true).then((data) => setState({ loading: false, ...data })), []);
  return { ...state, refresh };
}

// Where new uploads go: 'local' (this website) or 'drive'. Remembered in this browser and shared by every upload
// control on the page (changing it in one changes all). Drive is only used while it is connected.
const KEY = 'usacc-upload-target';
const listeners = new Set();
const readChoice = () => {
  try {
    return localStorage.getItem(KEY) === 'drive' ? 'drive' : 'local';
  } catch {
    return 'local'; // private mode
  }
};
const subscribe = (fn) => {
  listeners.add(fn);
  window.addEventListener('storage', fn);
  return () => {
    listeners.delete(fn);
    window.removeEventListener('storage', fn);
  };
};
const writeChoice = (value) => {
  try {
    localStorage.setItem(KEY, value);
  } catch {
    /* private mode */
  }
  listeners.forEach((fn) => fn());
};

export function useUploadTarget({ enabled = true } = {}) {
  const drive = useDriveStatus({ enabled });
  const choice = useSyncExternalStore(subscribe, readChoice, () => 'local');
  return { target: drive.connected && choice === 'drive' ? 'drive' : 'local', setTarget: writeChoice, drive };
}
