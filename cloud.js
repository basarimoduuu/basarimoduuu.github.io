'use strict';
/* Firebase: Google girişi, anlık veri paylaşımı, davet kodu ve ödevler.
 * app.js'ten sonra yüklenir. Bu ayarlar herkese açıktır; verileri firestore.rules korur. */
const FB_CONFIG = {
  apiKey: 'AIzaSyAIIUlZKIMeX4k4vu1CDgu7FPjRVlNaeUQ',
  authDomain: 'basarimodu-d0898.firebaseapp.com',
  projectId: 'basarimodu-d0898',
  storageBucket: 'basarimodu-d0898.firebasestorage.app',
  messagingSenderId: '196677727955',
  appId: '1:196677727955:web:b8400a87fba44162720626'
};
const SDK = 'https://www.gstatic.com/firebasejs/13.4.0/';

const C = { phase: 'loading', user: null, me: null, homework: [], attendance: [], students: [], notes: {}, hw: {}, att: {}, invite: '', synced: false };
let F, A, auth, db, subs = [], hwSubs = {}, attSubs = {}, pushTimer, changeNo = 0;

const dref = (...p) => F.doc(db, ...p);
const cref = (...p) => F.collection(db, ...p);
const fail = (e) => { console.error(e); toast(e && e.code === 'permission-denied' ? 'İzin yok: güvenlik kurallarını kontrol et.' : 'Bağlantı sorunu. İnternetini kontrol et.'); };

/* Yazı yazılırken ya da form açıkken ekranı yenileme; bitince yenile */
let renderWait;
function refresh() {
  clearTimeout(renderWait);
  const a = document.activeElement;
  if ($('.overlay') || (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.type !== 'checkbox')) { renderWait = setTimeout(refresh, 700); return; }
  render();
}

async function cloudStart() {
  try {
    const [app, am, fm] = await Promise.all(['app', 'auth', 'firestore'].map((m) => import(`${SDK}firebase-${m}.js`)));
    A = am; F = fm;
    const fb = app.initializeApp(FB_CONFIG);
    auth = A.getAuth(fb); db = F.getFirestore(fb);
    A.onAuthStateChanged(auth, (u) => { onUser(u).catch((e) => { fail(e); C.phase = 'error'; render(); }); });
  } catch (e) {
    console.error(e);
    // Çevrimdışı: daha önce giriş yapmış öğrenci kendi verisiyle devam edebilir
    C.phase = S.owner && S.role === 'student' ? 'offline' : 'error';
    render();
  }
}

function stopSubs() {
  subs.forEach((u) => u()); subs = [];
  Object.values(hwSubs).forEach((u) => u()); hwSubs = {};
  Object.values(attSubs).forEach((u) => u()); attSubs = {};
  clearTimeout(pushTimer);
  Object.assign(C, { me: null, homework: [], attendance: [], students: [], notes: {}, hw: {}, att: {}, invite: '', synced: false });
}

function adopt(u, role, name) {
  if (S.owner && S.owner !== u.uid) S = defaultState(); // telefonda başka hesabın verisi kalmasın
  S.owner = u.uid; S.role = role; S.profile.name = name;
  persist();
}

async function onUser(u) {
  stopSubs();
  C.user = u;
  if (!u) { C.phase = 'out'; render(); return; }
  C.phase = 'loading'; render();
  let p;
  try { const snap = await F.getDoc(dref('profiles', u.uid)); p = snap.exists() ? snap.data() : null; }
  catch (e) {
    if (S.owner !== u.uid) throw e;
    p = { role: S.role, name: S.profile.name };
  }
  if (!p) { C.phase = 'role'; render(); return; }
  adopt(u, p.role === 'teacher' ? 'teacher' : 'student', str(p.name, 40));
  C.phase = 'ready';
  if (S.role === 'teacher') await teacherStart(); else studentStart();
  render();
}

/* ---------- Öğrenci ---------- */
function studentStart() {
  const id = C.user.uid;
  let first = true;
  subs.push(F.onSnapshot(dref('students', id), (snap) => {
    const d = snap.exists() ? snap.data() : null;
    if (snap.metadata.fromCache && !d) return;
    C.me = d; C.synced = true;
    const hasData = d && Array.isArray(d.tasks);
    if (first) { first = false; if (!hasData || S.dirty) { S.dirty = true; push(); } }
    if (hasData && !S.dirty && !snap.metadata.hasPendingWrites) applyRemote(d);
    refresh();
  }, fail));
  subs.push(F.onSnapshot(cref('students', id, 'homework'), (q) => {
    C.homework = q.docs.map((x) => Object.assign(x.data(), { id: x.id }));
    refresh();
  }, fail));
  subs.push(F.onSnapshot(cref('students', id, 'attendance'), (q) => {
    C.attendance = cleanAtt(q.docs);
    refresh();
  }, fail));
}
/* Yoklama kayıtlarını temizle: belge adı tarih, durum 3 değerden biri */
function cleanAtt(docs) {
  return docs.map((x) => ({ date: x.id, status: str(x.data().status, 10) })).filter((r) => isDate(r.date) && ATT[r.status]);
}
function applyRemote(d) {
  if ($('.overlay')) { setTimeout(() => { if (C.me === d && !S.dirty) applyRemote(d); }, 700); return; }
  const c = cleanData(d);
  Object.assign(S, c); persist(); refresh();
}
function changed() { // app.js içindeki save() çağırır
  if (S.role !== 'student') return;
  changeNo++; S.dirty = true;
  clearTimeout(pushTimer);
  pushTimer = setTimeout(push, 500);
}
async function push() {
  if (!db || !C.user || !C.synced || S.role !== 'student') return; // bulut okunmadan üzerine yazma
  const n = changeNo;
  const data = cleanData({ tasks: S.tasks.slice(-500), goals: S.goals.slice(-500), exams: S.exams.slice(-500), targetNet: S.targetNet });
  const doc = Object.assign(data, { name: S.profile.name, updated: Date.now() });
  if (!C.me) Object.assign(doc, { teacherId: '', teacherName: '', inviteCode: '' });
  try {
    await F.setDoc(dref('students', C.user.uid), doc, { merge: true });
    if (n === changeNo) { S.dirty = false; persist(); }
  } catch (e) { fail(e); }
}
async function joinTeacher(raw) {
  const code = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length !== 8) { toast('Davet kodu 8 karakter olmalı.'); return; }
  try {
    const inv = await F.getDoc(dref('invites', code));
    if (!inv.exists()) { toast('Bu davet kodu bulunamadı.'); return; }
    await F.setDoc(dref('students', C.user.uid), { name: S.profile.name, teacherId: inv.data().teacherId, teacherName: str(inv.data().teacherName, 40), inviteCode: code, updated: Date.now() }, { merge: true });
    document.activeElement.blur();
    toast('Öğretmenine bağlandın 🎉'); push();
  } catch (e) { fail(e); }
}
const leaveTeacher = () => F.setDoc(dref('students', C.user.uid), { teacherId: '', teacherName: '', inviteCode: '' }, { merge: true }).catch(fail);
const setHomeworkDone = (hid, done) => F.updateDoc(dref('students', C.user.uid, 'homework', hid), { done, doneAt: done ? Date.now() : 0 }).catch(fail);

/* ---------- Öğretmen ---------- */
function newCode() {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return [...crypto.getRandomValues(new Uint8Array(8))].map((b) => abc[b % abc.length]).join('');
}
async function teacherStart() {
  const id = C.user.uid;
  const t = await F.getDoc(dref('teachers', id));
  if (t.exists()) C.invite = t.data().inviteCode;
  else {
    const code = newCode();
    await F.setDoc(dref('invites', code), { teacherId: id, teacherName: S.profile.name });
    await F.setDoc(dref('teachers', id), { inviteCode: code });
    C.invite = code;
  }
  subs.push(F.onSnapshot(F.query(cref('students'), F.where('teacherId', '==', id)), (q) => {
    C.students = q.docs.map((x) => {
      const d = x.data();
      return { id: x.id, name: str(d.name, 40) || 'İsimsiz öğrenci', updated: num(d.updated, 0, 4e12, Date.now()), data: cleanData(d) };
    });
    const ids = C.students.map((s) => s.id);
    Object.keys(hwSubs).filter((k) => !ids.includes(k)).forEach((k) => { hwSubs[k](); delete hwSubs[k]; delete C.hw[k]; });
    Object.keys(attSubs).filter((k) => !ids.includes(k)).forEach((k) => { attSubs[k](); delete attSubs[k]; delete C.att[k]; });
    ids.filter((k) => !attSubs[k]).forEach((k) => {
      attSubs[k] = F.onSnapshot(F.query(cref('students', k, 'attendance'), F.where('teacherId', '==', id)), (a) => {
        C.att[k] = cleanAtt(a.docs);
        refresh();
      }, fail);
    });
    ids.filter((k) => !hwSubs[k]).forEach((k) => {
      hwSubs[k] = F.onSnapshot(F.query(cref('students', k, 'homework'), F.where('teacherId', '==', id)), (h) => {
        C.hw[k] = h.docs.map((x) => Object.assign(x.data(), { id: x.id }));
        refresh();
      }, fail);
    });
    refresh();
  }, fail));
  subs.push(F.onSnapshot(cref('teachers', id, 'notes'), (q) => {
    C.notes = {};
    q.docs.forEach((x) => { C.notes[x.id] = str(x.data().note, 2000); });
    refresh();
  }, fail));
}
const giveHomework = (sid, hw) => F.addDoc(cref('students', sid, 'homework'), Object.assign(hw, { teacherId: C.user.uid, done: false, doneAt: 0, createdAt: Date.now() })).catch(fail);
const deleteHomework = (sid, hid) => F.deleteDoc(dref('students', sid, 'homework', hid)).catch(fail);
/* Yoklama: status boşsa kayıt silinir (işaret kaldırılır) */
const setAttendance = (sid, date, status) => (status
  ? F.setDoc(dref('students', sid, 'attendance', date), { teacherId: C.user.uid, date, status, updatedAt: Date.now() })
  : F.deleteDoc(dref('students', sid, 'attendance', date))).catch(fail);
const saveNote = (sid, note) => F.setDoc(dref('teachers', C.user.uid, 'notes', sid), { note }).then(() => toast('Not kaydedildi'), fail);
const removeStudent = (sid) => F.updateDoc(dref('students', sid), { teacherId: '', teacherName: '', inviteCode: '' }).catch(fail);

/* ---------- Hesap ---------- */
function signIn() {
  // Açılır pencere, dokunuşun hemen ardından açılmalı
  A.signInWithPopup(auth, new A.GoogleAuthProvider()).catch((e) => {
    console.error(e);
    if (e.code === 'auth/popup-blocked') toast('Açılır pencere engellendi. Safari ya da Chrome ile aç.');
    else if (e.code !== 'auth/popup-closed-by-user' && e.code !== 'auth/cancelled-popup-request') toast('Giriş yapılamadı. Safari ya da Chrome ile tekrar dene.');
  });
}
async function chooseRole(role, name) {
  try {
    await F.setDoc(dref('profiles', C.user.uid), { role, name });
    location.hash = role === 'teacher' ? '#/ogrenciler' : '#/ana';
    await onUser(C.user);
  } catch (e) { fail(e); }
}
function rename(name) {
  S.profile.name = name; save();
  F.setDoc(dref('profiles', C.user.uid), { role: S.role, name }).catch(fail);
  if (S.role === 'teacher') toast('Not: davet kodunda eski adın görünmeye devam eder.');
}
async function signOutNow() {
  if (S.dirty && !confirm('Henüz buluta gönderilmemiş değişiklikler var. Yine de çıkılsın mı?')) return;
  stopSubs();
  S = defaultState(); persist(); location.hash = '';
  await A.signOut(auth);
}
async function deleteCloudData() {
  const id = C.user.uid;
  try {
    stopSubs();
    const h = await F.getDocs(cref('students', id, 'homework'));
    await Promise.all(h.docs.map((x) => F.deleteDoc(x.ref)));
    const at = await F.getDocs(cref('students', id, 'attendance'));
    await Promise.all(at.docs.map((x) => F.deleteDoc(x.ref)));
    await F.deleteDoc(dref('students', id));
    await F.deleteDoc(dref('profiles', id));
    S = defaultState(); persist(); location.hash = '';
    await A.signOut(auth);
  } catch (e) { fail(e); }
}

render();
cloudStart();
