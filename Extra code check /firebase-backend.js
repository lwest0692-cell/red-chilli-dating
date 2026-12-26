// firebase-backend.js
// RedChilli: User Profile, Cover Photo, 6 Photo Slots & Auto-Sync (Firestore v10.12.2)

import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// 1. Firebase Initialize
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

// ग्लोबल एक्सेस (बाकी JS फ़ाइलों के लिए)
window.rcDb = db;
window.rcAuth = auth;

// 2. RedChilli HTML IDs (PDF से निकाली गई सभी सही IDs)
const PHOTO_SLOT_IDS = ["photoSlot1", "photoSlot2", "photoSlot3", "photoSlot4", "photoSlot5", "photoSlot6"];
const PROFILE_FIELD_IDS = ["profileName", "profileEmail", "profileAge", "profileGender", "profilePhone", "profileCity", "profileBio"];

// हेल्पर फ़ंक्शन
const getEl = (id) => document.getElementById(id);
const setVal = (id, val) => {
  const el = getEl(id);
  if (el && val !== undefined && val !== null) el.value = val;
};
const getVal = (id) => {
  const el = getEl(id);
  return el ? el.value.trim() : "";
};

// किसी एलिमेंट (कवर या फ़ोटो स्लॉट) से इमेज URL या backgroundImage पढ़ें
function readImageFromElement(el) {
  if (!el) return "";
  const img = el.querySelector("img");
  if (img && img.src && !img.src.startsWith(window.location.href)) return img.src;
  if (el.tagName === "IMG" && el.src) return el.src;
  const bg = el.style.backgroundImage;
  if (bg && bg !== "none") {
    return bg.replace(/^url\(["']?/, "").replace(/["']?\)$/, "");
  }
  return "";
}

// किसी एलिमेंट (कवर या फ़ोटो स्लॉट) में इमेज वापस सेट करें
function applyImageToElement(el, url) {
  if (!el || !url) return;
  const img = el.querySelector("img");
  if (img) {
    img.src = url;
    img.style.display = "block";
  } else if (el.tagName === "IMG") {
    el.src = url;
  } else {
    el.style.backgroundImage = `url("${url}")`;
    el.style.backgroundSize = "cover";
    el.style.backgroundPosition = "center";
  }
}

// 3. प्रोफ़ाइल + कवर फ़ोटो + 6 फ़ोटो स्लॉट को UI में ऑटो-लोड करें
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

    // टेक्स्ट फ़ील्ड्स भरें
    setVal("profileName", data.name || user.displayName || "");
    setVal("profileEmail", data.email || user.email || "");
    setVal("profileAge", data.age || "");
    setVal("profileGender", data.gender || "");
    setVal("profilePhone", data.phone || "");
    setVal("profileCity", data.city || "");
    setVal("profileBio", data.bio || "");

    // हेडर / अवतार फ़ोटो और नाम अपडेट करें
    const headerPhoto = getEl("headerProfilePhoto") || getEl("profileAvatarPreview") || getEl("userAvatar");
    const headerInitials = getEl("headerProfileInitials");
    const mainPhoto = data.photoURL || (data.photos && data.photos.photoSlot1) || user.photoURL || "";
    if (headerPhoto && mainPhoto) {
      headerPhoto.src = mainPhoto;
      headerPhoto.style.display = "block";
      if (headerInitials) headerInitials.style.display = "none";
    }

    const nameDisplay = getEl("sidebarUserName") || getEl("headerUserName");
    if (nameDisplay) nameDisplay.textContent = data.name || user.displayName || "User";

    // कवर फ़ोटो (rcCoverStage123) लोड करें
    if (data.coverPhoto) {
      applyImageToElement(getEl("rcCoverStage123"), data.coverPhoto);
    }

    // 6 फ़ोटो स्लॉट (photoSlot1 - photoSlot6) लोड करें
    if (data.photos && typeof data.photos === "object") {
      PHOTO_SLOT_IDS.forEach((slotId) => {
        if (data.photos[slotId]) {
          applyImageToElement(getEl(slotId), data.photos[slotId]);
        }
      });
    }

    window.currentUserProfile = data;
  } catch (err) {
    console.error("❌ Error loading profile:", err);
  }
}

// 4. प्रोफ़ाइल + कवर + 6 फ़ोटो को Firestore में सेव करें
async function saveUserProfile(e, isAutoSync = false) {
  if (e && typeof e.preventDefault === "function") e.preventDefault();
  const user = auth.currentUser;
  if (!user) {
    if (!isAutoSync) alert("please log in first.!");
    return;
  }

  const saveBtn = !isAutoSync ? getEl("saveProfile") : null;
  const oldText = saveBtn ? saveBtn.textContent : "Save";
  if (saveBtn) {
    saveBtn.disabled = true;
    saveBtn.textContent = "Saving...";
  }

  try {
    // 6 फ़ोटो स्लॉट इकट्ठा करें
    const photos = {};
    PHOTO_SLOT_IDS.forEach((slotId) => {
      const imgUrl = readImageFromElement(getEl(slotId));
      if (imgUrl) photos[slotId] = imgUrl;
    });

    // कवर फ़ोटो पढ़ें
    const coverPhoto = readImageFromElement(getEl("rcCoverStage123"));

    const profileData = {
      uid: user.uid,
      email: getVal("profileEmail") || user.email || "",
      name: getVal("profileName") || user.displayName || "",
      age: getVal("profileAge"),
      gender: getVal("profileGender"),
      phone: getVal("profilePhone"),
      city: getVal("profileCity"),
      bio: getVal("profileBio"),
      updatedAt: serverTimestamp()
    };

    if (coverPhoto) profileData.coverPhoto = coverPhoto;
    if (Object.keys(photos).length > 0) profileData.photos = photos;

    await setDoc(doc(db, "users", user.uid), profileData, { merge: true });
    window.currentUserProfile = { ...(window.currentUserProfile || {}), ...profileData };

    if (!isAutoSync) {
      alert("✅ Your profile has been successfully saved!");
    }
    console.log(isAutoSync ? "🔄 Auto-synced to Firestore" : "✅ Profile saved to Firestore:", profileData);
  } catch (err) {
    console.error("❌ Error saving profile:", err);
    if (!isAutoSync) {
      alert("Trouble saving profile: " + err.message);
    }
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

// 6. Save बटन लिसनर + कवर और फ़ोटो स्लॉट क्लिक पर ऑटो-सिंक
document.addEventListener("click", (e) => {
  if (!e.target) return;

  if (e.target.id === "saveProfile" || e.target.closest("#saveProfile")) {
    saveUserProfile(e, false);
  } else if (e.target.closest("#rcUpdateCoverBtn, [id^='photoSlot']")) {
    // फ़ोटो अपलोड/चेंज होने के थोड़ी देर बाद अपने-आप सेव करें
    setTimeout(() => saveUserProfile(null, true), 1500);
  }
});

// 7. टेक्स्ट इनपुट बदलते ही (Debounce के साथ) अपने-आप सेव करें
let autoSyncTimer;
document.addEventListener("input", (e) => {
  if (e.target && PROFILE_FIELD_IDS.includes(e.target.id)) {
    clearTimeout(autoSyncTimer);
    autoSyncTimer = setTimeout(() => saveUserProfile(null, true), 1000);
  }
});

// मैन्युअल सिंक के लिए ग्लोबल एक्सेस
window.rcSaveUserProfile = saveUserProfile;
