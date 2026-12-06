import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  getFirestore, doc, getDoc, setDoc, collection, getDocs, addDoc, deleteDoc, updateDoc, query, orderBy, serverTimestamp
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { firebaseConfig } from './firebase-config.js';
import { normalize } from './data.js';

export const configured = !!firebaseConfig.apiKey && !/PASTE/.test(firebaseConfig.apiKey);

let db, auth;
if (configured) {
  const app = initializeApp(firebaseConfig);
  db = getFirestore(app);
  auth = getAuth(app);
}

const mainRef = () => doc(db, 'site', 'main');

// بيرجّع بيانات الموقع والمعرض. لو Firebase مش مربوط أو فيه خطأ، بيرجّع الافتراضي.
export async function loadSite(opts = {}) {
  if (!configured) return { data: normalize({}), gallery: [], libPhotos: [] };
  let data = normalize({});
  let gallery = [];
  try {
    const snap = await getDoc(mainRef());
    if (snap.exists()) data = normalize(snap.data());
  } catch (e) { console.warn('site data', e); }
  try {
    const q = await getDocs(query(collection(db, 'gallery'), orderBy('createdAt', 'asc')));
    gallery = q.docs.map((x) => ({ id: x.id, data: x.data().data || '', caption: x.data().caption || '' })).filter((g) => /^data:image\//.test(g.data));
  } catch (e) { console.warn('gallery', e); }
  let libPhotos = [];
  if (opts.withLibrary) {
    try {
      const q = await getDocs(query(collection(db, 'library'), orderBy('createdAt', 'asc')));
      libPhotos = q.docs.map((x) => ({ id: x.id, groupId: x.data().groupId || '', data: x.data().data || '' })).filter((p) => /^data:image\//.test(p.data));
    } catch (e) { console.warn('library', e); }
  }
  return { data, gallery, libPhotos };
}

export const saveSite = (d) => setDoc(mainRef(), normalize(d));
export const addPhoto = async (data) => {
  const r = await addDoc(collection(db, 'gallery'), { data, caption: '', createdAt: serverTimestamp() });
  return r.id;
};
export const deletePhoto = (id) => deleteDoc(doc(db, 'gallery', id));
export const setCaption = (id, caption) => updateDoc(doc(db, 'gallery', id), { caption: String(caption || '').slice(0, 120) });

export const login = (email, pw) => signInWithEmailAndPassword(auth, email, pw);
export const logout = () => signOut(auth);
export const onUser = (cb) => (configured ? onAuthStateChanged(auth, cb) : cb(null));

export const addLibPhoto = async (groupId, data) => {
  const r = await addDoc(collection(db, 'library'), { groupId, data, createdAt: serverTimestamp() });
  return r.id;
};
export const deleteLibPhoto = (id) => deleteDoc(doc(db, 'library', id));
