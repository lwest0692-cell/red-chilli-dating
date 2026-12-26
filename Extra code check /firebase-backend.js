// firebase-backend.js
// RedChilli Step 1: User Profile Save & Auto-Load (Firestore)

import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// 1. Firebase Initialize (अगर पहले से initialize है तो उसी को यूज़ करेगा)
const firebaseConfig = {
  apiKey: "AIzaSyDjpDD10AEaSFhhr_dF3v2rl6EwD9RlCsI",
  authDomain: "redchilli-online-dating.firebaseapp.com",
  databaseURL: "https://redchilli-online-dating-default-rtdb.firebaseio.com",
  projectId: "redchilli-online-dating",
  storageBucket: "redchilli-online-dating.firebasestorage.app",
  messagingSenderId: "581259008314",
  appId: "1:581259008314:web:1d4a5eed339bfe5bd45803",
  measurementId: "G-1RXPQ3ZG52"
};


const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// ग्लोबल एक्सेस (आगे के स्टेप्स और बाकी JS फ़ाइलों के लिए)
window.rcDb = db;
window.rcAuth = auth;

// 2. हेल्पर फ़ंक्शन
const getEl = (id) => document.getElementById(id);
const setVal = (id, val) => {
  const el = getEl(id);
  if (el && val !== undefined && val !== null) el.value = val;
};
const getVal = (id) => {
  const el = getEl(id);
  return el ? el.value.trim() : "";
};

// 3. प्रोफ़ाइल डेटा को UI में ऑटो-लोड करें
async function loadUserProfile(user) {
  if (!user) return;
  try {
    const userRef = doc(db, "users", user.uid);
    const snap = await getDoc(userRef);

    let data = {};
    if (snap.exists()) {
      data = snap.data();
      console.log("✅ Profile loaded from Firestore:", data);
    } else {
      data = {
        uid: user.uid,
        name: user.displayName || "New User",
        email: user.email || "",
        photoURL: user.photoURL || "",
        coins: 50,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };
      await setDoc(userRef, data, { merge: true });
      console.log("🎉 New user profile created in Firestore!");
    }

    setVal("profileName", data.name || user.displayName || "");
    setVal("profileAge", data.age || "");
    setVal("profileCity", data.city || "");
    setVal("profileBio", data.bio || "");
    setVal("profileGender", data.gender || "");

    const avatarImg = getEl("profileAvatarPreview") || getEl("userAvatar");
    if (avatarImg && (data.photoURL || user.photoURL)) {
      avatarImg.src = data.photoURL || user.photoURL;
    }

    const nameDisplay = getEl("sidebarUserName") || getEl("headerUserName");
    if (nameDisplay) nameDisplay.textContent = data.name || user.displayName || "User";

    window.currentUserProfile = data;
  } catch (err) {
    console.error("❌ Error loading profile:", err);
  }
}

// 4. Save Profile बटन क्लिक होने पर Firestore में सेव करें
async function saveUserProfile(e) {
  if (e) e.preventDefault();
  const user = auth.currentUser;
  if (!user) {
    alert("कृपया पहले लॉगिन करें!");
    return;
  }

  const saveBtn = getEl("saveProfile");
  const oldText = saveBtn ? saveBtn.textContent : "Save";
  if (saveBtn) {
    saveBtn.disabled = true;
    saveBtn.textContent = "Saving...";
  }

  try {
    const profileData = {
      uid: user.uid,
      email: user.email || "",
      name: getVal("profileName") || user.displayName || "",
      age: getVal("profileAge"),
      city: getVal("profileCity"),
      bio: getVal("profileBio"),
      gender: getVal("profileGender"),
      updatedAt: serverTimestamp()
    };

    await setDoc(doc(db, "users", user.uid), profileData, { merge: true });
    window.currentUserProfile = { ...(window.currentUserProfile || {}), ...profileData };

    alert("✅ आपकी प्रोफ़ाइल सफलतापूर्वक सेव हो गई!");
    console.log("✅ Profile saved to Firestore:", profileData);
  } catch (err) {
    console.error("❌ Error saving profile:", err);
    alert("प्रोफ़ाइल सेव करने में दिक्कत आई: " + err.message);
  } finally {
    if (saveBtn) {
      saveBtn.disabled = false;
      saveBtn.textContent = oldText;
    }
  }
}

// 5. लॉगिन होते ही ऑटो-लोड
onAuthStateChanged(auth, (user) => {
  if (user) {
    loadUserProfile(user);
  }
});

// 6. Save बटन लिसनर
document.addEventListener("click", (e) => {
  if (e.target && (e.target.id === "saveProfile" || e.target.closest("#saveProfile"))) {
    saveUserProfile(e);
  }
});
