// firebase-backend.js
// RedChilli: Exact Screenshot Serial Order + No Extra Buttons + Hide Own Card on Dashboard

import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  collection,
  getDocs,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { getStorage, ref, uploadString, getDownloadURL } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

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
const storage = getStorage(app);

window.rcDb = db;
window.rcAuth = auth;
window.rcStorage = storage;

// स्क्रीनशॉट के हिसाब से फ़ोटो स्लॉट
const PHOTO_SLOT_IDS = [
  "photoSlot1",
  "photoSlot2",
  "photoSlot3",
  "photoSlot4",
  "photoSlot5",
  "photoSlot6"
];

// स्क्रीनशॉट के हिसाब से एक्स्ट्रा फ़ील्ड्स (सीरियल से)
const EXTRA_FIELD_MAP = {
  vibeTag: ["spotlightVibeTag", "vibeTag", "profileVibeTag"],
  cardFrame: ["cardAccentFrame", "cardFrame", "profileCardFrame"],
  pronouns: ["profilePronouns", "pronouns"],
  relationshipGoal: ["profileIntent", "profileGoal", "relationshipGoal"],
  interests: ["profileInterests", "interests"]
};

// स्क्रीनशॉट के हिसाब से Profile Details (1 से 13, बिल्कुल उसी सीरियल में!)
const DETAIL_FIELDS = [
  { key: "looking_for", labels: ["Looking for"] },
  { key: "open_to", labels: ["Open to...", "Open to"] },
  { key: "languages", labels: ["Add languages", "Languages"] },
  { key: "zodiac", labels: ["Zodiac"] },
  { key: "education", labels: ["Education"] },
  { key: "family_plans", labels: ["Family Plans"] },
  { key: "communication_style", labels: ["Communication Style"] },
  { key: "love_style", labels: ["Love Style"] },
  { key: "pets", labels: ["Pets"] },
  { key: "drinking", labels: ["Drinking"] },
  { key: "smoking", labels: ["Smoking"] },
  { key: "workout", labels: ["Workout"] },
  { key: "social_media", labels: ["Social Media"] }
];

// Helper Functions
const getEl = (id) => document.getElementById(id);
const getVal = (id) => {
  const el = getEl(id);
  return el && el.value !== undefined ? String(el.value).trim() : "";
};
const setVal = (id, val) => {
  const el = getEl(id);
  if (el && val !== undefined && val !== null) el.value = val;
};

function getFirstVal(idList) {
  for (const id of idList) {
    const el = getEl(id);
    if (el && el.value !== undefined) return String(el.value).trim();
  }
  return "";
}

function setFirstVal(idList, val) {
  if (val === undefined || val === null || val === "") return;
  for (const id of idList) {
    const el = getEl(id);
    if (el) { el.value = val; return; }
  }
}

function readImageFromElement(el) {
  if (!el) return "";
  const img = el.querySelector("img");
  if (img && img.src && !img.src.startsWith(window.location.href)) return img.src;
  if (el.tagName === "IMG" && el.src) return el.src;
  const bg = el.style.backgroundImage;
  if (bg && bg !== "none") return bg.replace(/^url\(["']?/, "").replace(/["']?\)$/, "");
  return "";
}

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

async function uploadIfBase64(uid, pathName, dataUrl) {
  if (!dataUrl || !dataUrl.startsWith("data:image")) return dataUrl;
  try {
    const storageRef = ref(storage, `users/${uid}/${pathName}.jpg`);
    await uploadString(storageRef, dataUrl, "data_url");
    return await getDownloadURL(storageRef);
  } catch (err) {
    console.error(`Storage upload failed for ${pathName}:`, err);
    return "";
  }
}

// Profile Details को स्क्रीनशॉट के सीरियल में पढ़ें
function readProfileDetailsFromUI() {
  const details = {};
  const profileView = getEl("view-profile") || document;
  const rows = profileView.querySelectorAll("div, button, li");

  DETAIL_FIELDS.forEach((field) => {
    for (const row of rows) {
      if (row.children.length < 2 || row.innerText.length > 220) continue;
      const firstText = (row.children[0].innerText || "").trim().toLowerCase();
      if (field.labels.some((l) => l.toLowerCase() === firstText)) {
        const lastChild = row.children[row.children.length - 1];
        const val = (lastChild.innerText || "").trim().replace(/[›>]+$/, "").trim();
        if (val && !field.labels.some((l) => l.toLowerCase() === val.toLowerCase()) && val !== "Select") {
          details[field.key] = val;
        }
        break;
      }
    }
  });

  return details;
}

// Profile Details को वापस UI में लगाएँ
function applyProfileDetailsToUI(details) {
  if (!details || typeof details !== "object") return;
  const profileView = getEl("view-profile") || document;
  const rows = profileView.querySelectorAll("div, button, li");

  DETAIL_FIELDS.forEach((field) => {
    const savedVal = details[field.key];
    if (!savedVal) return;
    for (const row of rows) {
      if (row.children.length < 2 || row.innerText.length > 220) continue;
      const firstText = (row.children[0].innerText || "").trim().toLowerCase();
      if (field.labels.some((l) => l.toLowerCase() === firstText)) {
        const lastChild = row.children[row.children.length - 1];
        const span = lastChild.querySelector("span") || lastChild;
        span.innerText = savedVal;
        break;
      }
    }
  });
}

// 2. Dashboard पर सिर्फ़ दूसरे यूज़र्स के कार्ड दिखाएँ (खुद का कार्ड कभी नहीं दिखेगा)
async function loadOtherUsersForCards(currentUid) {
  try {
    const snap = await getDocs(collection(db, "users"));
    const otherUsers = [];

    snap.forEach((docSnap) => {
      if (docSnap.id === currentUid) return; // खुद का कार्ड छुपाएँ

      const d = docSnap.data() || {};
      const mainPhoto = d.photoURL || (d.photos && d.photos.photoSlot1) || "";
      const tags = typeof d.interests === "string"
        ? d.interests.split(",").map(t => t.trim()).filter(Boolean)
        : (Array.isArray(d.interests) ? d.interests : []);

      otherUsers.push({
        id: docSnap.id,
        name: d.name || "Member",
        age: d.age || "",
        gender: d.gender || "",
        city: d.city || "",
        bio: d.bio || "Good conversations & new vibes",
        photo: mainPhoto,
        photos: mainPhoto ? [mainPhoto] : [],
        tags: tags.slice(0, 3),
        verified: Boolean(d.verified),
        plan: d.plan || "",
        isVip: d.plan === "vip",
        isBoosted: Boolean(d.isBoosted)
      });
    });

    window.rcFirebaseProfiles = otherUsers;

    const root1 = document.getElementById("dashboardPeople");
    const root2 = document.getElementById("dashboardPeopleRow2");

    if (typeof window.personCard === "function") {
      if (root1) {
        root1.innerHTML = otherUsers.length
          ? otherUsers.map(p => window.personCard(p, "discover")).join("")
          : '<div class="empty">अभी कोई अन्य यूज़र उपलब्ध नहीं है।</div>';
        if (typeof window.bindCards === "function") window.bindCards(root1);
      }
      if (root2) {
        root2.innerHTML = [...otherUsers].reverse().map(p => window.personCard(p, "discover")).join("");
        if (typeof window.bindCards === "function") window.bindCards(root2);
      }
    }
  } catch (err) {
    console.error("Error loading other users:", err);
  }
}

// 3. अपना प्रोफ़ाइल Firebase से लोड करें (सीरियल से)
async function loadUserProfile(user) {
  if (!user) return;
  try {
    const userRef = doc(db, "users", user.uid);
    const snap = await getDoc(userRef);

    let data = {};
    if (snap.exists()) {
      data = snap.data();
    } else {
      data = {
        uid: user.uid,
        name: user.displayName || "New User",
        email: user.email || "",
        photoURL: user.photoURL || "",
        coins: 100,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };
      await setDoc(userRef, data, { merge: true });
    }

    // [1] Profile Customization
    setFirstVal(EXTRA_FIELD_MAP.vibeTag, data.vibeTag);
    setFirstVal(EXTRA_FIELD_MAP.cardFrame, data.cardFrame);

    // [2] Basic Info (स्क्रीनशॉट के ठीक उसी सीरियल में)
    setVal("profileName", data.name || user.displayName || "");
    setVal("profileEmail", data.email || user.email || "");
    setVal("profileAge", data.age || "");
    setFirstVal(EXTRA_FIELD_MAP.pronouns, data.pronouns);
    setFirstVal(EXTRA_FIELD_MAP.relationshipGoal, data.relationshipGoal);
    setVal("profileCity", data.city || "");
    setVal("profileBio", data.bio || "");
    setFirstVal(EXTRA_FIELD_MAP.interests, data.interests);
    setVal("profileGender", data.gender || "");
    setVal("profilePhone", data.phone || "");

    // [3] Header Profile Icon Photo
    const headerPhoto = getEl("headerProfilePhoto");
    const headerInitials = getEl("headerProfileInitials");
    const mainPhoto = data.photoURL || (data.photos && data.photos.photoSlot1) || user.photoURL || "";
    if (headerPhoto && mainPhoto) {
      headerPhoto.src = mainPhoto;
      headerPhoto.style.display = "block";
      if (headerInitials) headerInitials.style.display = "none";
    }

    // [4] Cover Photo & 6 Profile Photos
    if (data.coverPhoto) {
      applyImageToElement(getEl("rcCoverStage123"), data.coverPhoto);
    }
    if (data.photos && typeof data.photos === "object") {
      PHOTO_SLOT_IDS.forEach((slotId) => {
        if (data.photos[slotId]) applyImageToElement(getEl(slotId), data.photos[slotId]);
      });
    }

    // [5] Profile Details (13 आइटम)
    if (data.profileDetails) applyProfileDetailsToUI(data.profileDetails);

    // [6] Coins
    if (typeof data.coins === "number") {
      window.coins = data.coins;
      ["#coinTop", "#coinStat", "#walletBalance"].forEach(s => {
        const e = document.querySelector(s);
        if (e) e.textContent = data.coins;
      });
    }

    window.currentUserProfile = data;
    window.rcCurrentUser = user;

    await loadOtherUsersForCards(user.uid);
  } catch (err) {
    console.error("Error loading profile:", err);
  }
}

// 4. सब कुछ Firebase में सेव करें (बिल्कुल स्क्रीनशॉट के सीरियल में!)
async function saveUserProfile(e, isAutoSync = false) {
  if (e && typeof e.preventDefault === "function") e.preventDefault();
  const user = auth.currentUser;
  if (!user) {
    if (!isAutoSync) alert("Please log in first!");
    return;
  }

  const saveBtn = !isAutoSync ? getEl("saveProfile") : null;
  const oldText = saveBtn ? saveBtn.textContent : "Save";
  if (saveBtn) { saveBtn.disabled = true; saveBtn.textContent = "Saving..."; }

  try {
    // 1. पहले 6 फ़ोटो और कवर फ़ोटो Storage में अपलोड करें
    const photos = {};
    for (const slotId of PHOTO_SLOT_IDS) {
      const rawImg = readImageFromElement(getEl(slotId));
      if (rawImg) {
        const cleanUrl = await uploadIfBase64(user.uid, slotId, rawImg);
        if (cleanUrl) photos[slotId] = cleanUrl;
      }
    }

    const rawCover = readImageFromElement(getEl("rcCoverStage123"));
    const coverPhoto = rawCover ? await uploadIfBase64(user.uid, "coverPhoto", rawCover) : "";

    // 2. अब सारा डेटा बिल्कुल स्क्रीनशॉट के सीरियल में सजाएँ
    const profileData = {
      // Section 1: Customization
      vibeTag: getFirstVal(EXTRA_FIELD_MAP.vibeTag),
      cardFrame: getFirstVal(EXTRA_FIELD_MAP.cardFrame),

      // Section 2: Basic Info
      name: getVal("profileName") || user.displayName || "",
      email: getVal("profileEmail") || user.email || "",
      age: getVal("profileAge"),
      pronouns: getFirstVal(EXTRA_FIELD_MAP.pronouns),
      relationshipGoal: getFirstVal(EXTRA_FIELD_MAP.relationshipGoal),
      city: getVal("profileCity"),
      bio: getVal("profileBio"),
      interests: getFirstVal(EXTRA_FIELD_MAP.interests),
      gender: getVal("profileGender"),
      phone: getVal("profilePhone"),

      // Section 3: Photos
      coverPhoto: coverPhoto || (window.currentUserProfile && window.currentUserProfile.coverPhoto) || "",
      photoURL: photos.photoSlot1 || (window.currentUserProfile && window.currentUserProfile.photoURL) || user.photoURL || "",
      photos: {
        ...(window.currentUserProfile && window.currentUserProfile.photos ? window.currentUserProfile.photos : {}),
        ...photos
      },

      // Section 4: Profile Details (13 आइटम)
      profileDetails: readProfileDetailsFromUI(),

      // Section 5: System
      uid: user.uid,
      updatedAt: serverTimestamp()
    };

    await setDoc(doc(db, "users", user.uid), profileData, { merge: true });
    window.currentUserProfile = { ...(window.currentUserProfile || {}), ...profileData };

    if (!isAutoSync) alert("✅ Your complete profile has been saved to Firebase!");
  } catch (err) {
    console.error("Error saving profile:", err);
    if (!isAutoSync) alert("Trouble saving profile: " + err.message);
  } finally {
    if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = oldText; }
  }
}

// 5. Auto-Load & Auto-Sync Listeners
onAuthStateChanged(auth, (user) => {
  if (user) loadUserProfile(user);
});

document.addEventListener("click", (e) => {
  if (!e.target) return;
  if (e.target.id === "saveProfile" || e.target.closest("#saveProfile")) {
    saveUserProfile(e, false);
  } else if (e.target.closest("#rcUpdateCoverBtn, [id^='photoSlot']")) {
    setTimeout(() => saveUserProfile(null, true), 1800);
  }
});

let autoSyncTimer;
document.addEventListener("input", (e) => {
  if (e.target && e.target.closest("#view-profile")) {
    clearTimeout(autoSyncTimer);
    autoSyncTimer = setTimeout(() => saveUserProfile(null, true), 1200);
  }
});
document.addEventListener("change", (e) => {
  if (e.target && e.target.closest("#view-profile")) {
    clearTimeout(autoSyncTimer);
    autoSyncTimer = setTimeout(() => saveUserProfile(null, true), 800);
  }
});

window.rcSaveUserProfile = saveUserProfile;
window.rcLoadOtherUsers = () => auth.currentUser && loadOtherUsersForCards(auth.currentUser.uid);
