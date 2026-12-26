// firebase-backend.js
// RedChilli Step 3: Complete Profile Sync (All Inputs + 6 Photos + Cover + Profile Details)

import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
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

// 2. HTML IDs और डिटेल्स की लिस्ट
const PHOTO_SLOT_IDS = ["photoSlot1", "photoSlot2", "photoSlot3", "photoSlot4", "photoSlot5", "photoSlot6"];

const EXTRA_FIELD_MAP = {
  pronouns: ["profilePronouns", "pronouns"],
  relationshipGoal: ["profileGoal", "relationshipGoal", "profileRelationshipGoal"],
  interests: ["profileInterests", "interests"],
  vibeTag: ["spotlightVibeTag", "vibeTag", "profileVibeTag"],
  cardFrame: ["cardAccentFrame", "cardFrame", "profileCardFrame"]
};

const DETAIL_LABELS = [
  "Looking for",
  "Open to...",
  "Open to",
  "Add languages",
  "Languages",
  "Zodiac",
  "Education",
  "Family Plans",
  "Communication Style",
  "Love Style",
  "Pets",
  "Drinking",
  "Smoking",
  "Workout",
  "Social Media"
];

const getEl = (id) => document.getElementById(id);
const setVal = (id, val) => {
  const el = getEl(id);
  if (el && val !== undefined && val !== null) el.value = val;
};
const getVal = (id) => {
  const el = getEl(id);
  return el ? el.value.trim() : "";
};

// किसी भी संभावित ID से वैल्यू पढ़ें
function getFirstVal(idList) {
  for (const id of idList) {
    const el = getEl(id);
    if (el && el.value !== undefined) return el.value.trim();
  }
  return "";
}

// किसी भी संभावित ID में वैल्यू सेट करें
function setFirstVal(idList, val) {
  if (val === undefined || val === null || val === "") return;
  for (const id of idList) {
    const el = getEl(id);
    if (el) {
      el.value = val;
      return;
    }
  }
}

// एलिमेंट से इमेज URL या base64 पढ़ें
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

// एलिमेंट में इमेज वापस सेट करें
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

// ⭐ base64 इमेज को Firebase Storage में अपलोड करके छोटा URL लौटाएँ
async function uploadIfBase64(uid, pathName, dataUrl) {
  if (!dataUrl || !dataUrl.startsWith("data:image")) return dataUrl;
  try {
    const storageRef = ref(storage, `users/${uid}/${pathName}.jpg`);
    await uploadString(storageRef, dataUrl, "data_url");
    return await getDownloadURL(storageRef);
  } catch (err) {
    console.error(`❌ Storage upload failed for ${pathName}:`, err);
    return "";
  }
}

// ⭐ नीचे वाले "Profile details - tap to select" की सभी रो अपने-आप पढ़ें
function readProfileDetailsFromUI() {
  const details = {};
  const profileView = getEl("view-profile") || document;
  const rows = profileView.querySelectorAll("div, button, li");

  rows.forEach((row) => {
    // बहुत बड़े कंटेनर को छोड़ दें
    if (row.children.length < 2 || row.innerText.length > 200) return;

    const firstText = (row.children[0].innerText || "").trim();
    const matchedLabel = DETAIL_LABELS.find(
      (label) => label.toLowerCase() === firstText.toLowerCase()
    );

    if (matchedLabel) {
      const lastChild = row.children[row.children.length - 1];
      let val = (lastChild.innerText || "").trim();
      // आखिर का एरो निशान (› या >) हटाएँ
      val = val.replace(/[›>]+$/, "").trim();
      if (val && val !== matchedLabel) {
        const cleanKey = matchedLabel.replace(/[^a-zA-Z0-9]/g, "_").toLowerCase();
        details[cleanKey] = val;
      }
    }
  });

  return details;
}

// ⭐ Firestore से आए "profileDetails" को वापस UI रो में दिखाएँ
function applyProfileDetailsToUI(details) {
  if (!details || typeof details !== "object") return;
  const profileView = getEl("view-profile") || document;
  const rows = profileView.querySelectorAll("div, button, li");

  rows.forEach((row) => {
    if (row.children.length < 2 || row.innerText.length > 200) return;
    const firstText = (row.children[0].innerText || "").trim();
    const matchedLabel = DETAIL_LABELS.find(
      (label) => label.toLowerCase() === firstText.toLowerCase()
    );

    if (matchedLabel) {
      const cleanKey = matchedLabel.replace(/[^a-zA-Z0-9]/g, "_").toLowerCase();
      if (details[cleanKey]) {
        const lastChild = row.children[row.children.length - 1];
        const span = lastChild.querySelector("span") || lastChild;
        span.innerText = details[cleanKey];
      }
    }
  });
}

// 3. प्रोफ़ाइल + कवर + 6 फ़ोटो + सभी डिटेल्स को UI में लोड करें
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
    }

    // बेसिक फ़ील्ड्स
    setVal("profileName", data.name || user.displayName || "");
    setVal("profileEmail", data.email || user.email || "");
    setVal("profileAge", data.age || "");
    setVal("profileGender", data.gender || "");
    setVal("profilePhone", data.phone || "");
    setVal("profileCity", data.city || "");
    setVal("profileBio", data.bio || "");

    // एक्स्ट्रा फ़ील्ड्स (Pronouns, Goal, Interests, Vibe Tag, Card Frame)
    Object.keys(EXTRA_FIELD_MAP).forEach((key) => {
      setFirstVal(EXTRA_FIELD_MAP[key], data[key]);
    });

    // हेडर अवतार और नाम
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

    // कवर फ़ोटो
    if (data.coverPhoto) {
      applyImageToElement(getEl("rcCoverStage123"), data.coverPhoto);
    }

    // 6 फ़ोटो स्लॉट
    if (data.photos && typeof data.photos === "object") {
      PHOTO_SLOT_IDS.forEach((slotId) => {
        if (data.photos[slotId]) {
          applyImageToElement(getEl(slotId), data.photos[slotId]);
        }
      });
    }

    // नीचे वाले Profile details
    if (data.profileDetails) {
      applyProfileDetailsToUI(data.profileDetails);
    }

    window.currentUserProfile = data;
  } catch (err) {
    console.error("❌ Error loading profile:", err);
  }
}

// 4. सब कुछ एक साथ Firestore में सेव करें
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
    // 1. सभी 6 फ़ोटो स्लॉट (photoSlot1 - photoSlot6)
    const photos = {};
    for (const slotId of PHOTO_SLOT_IDS) {
      const rawImg = readImageFromElement(getEl(slotId));
      if (rawImg) {
        const cleanUrl = await uploadIfBase64(user.uid, slotId, rawImg);
        if (cleanUrl) photos[slotId] = cleanUrl;
      }
    }

    // 2. कवर फ़ोटो
    const rawCover = readImageFromElement(getEl("rcCoverStage123"));
    const coverPhoto = rawCover ? await uploadIfBase64(user.uid, "coverPhoto", rawCover) : "";

    // 3. बेसिक + एक्स्ट्रा फ़ील्ड्स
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

    Object.keys(EXTRA_FIELD_MAP).forEach((key) => {
      const val = getFirstVal(EXTRA_FIELD_MAP[key]);
      if (val) profileData[key] = val;
    });

    // 4. नीचे वाले Profile details
    const profileDetails = readProfileDetailsFromUI();
    if (Object.keys(profileDetails).length > 0) {
      profileData.profileDetails = profileDetails;
    }

    if (coverPhoto) profileData.coverPhoto = coverPhoto;
    if (Object.keys(photos).length > 0) profileData.photos = photos;

    await setDoc(doc(db, "users", user.uid), profileData, { merge: true });
    window.currentUserProfile = { ...(window.currentUserProfile || {}), ...profileData };

    if (!isAutoSync) {
      alert("✅ Your complete profile has been saved!");
    }
    console.log(isAutoSync ? "🔄 Auto-synced complete profile" : "✅ Complete profile saved:", profileData);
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
  if (user) loadUserProfile(user);
});

// 6. Save बटन लिसनर + कवर/फ़ोटो स्लॉट क्लिक पर ऑटो-सिंक
document.addEventListener("click", (e) => {
  if (!e.target) return;

  if (e.target.id === "saveProfile" || e.target.closest("#saveProfile")) {
    saveUserProfile(e, false);
  } else if (e.target.closest("#rcUpdateCoverBtn, [id^='photoSlot']")) {
    setTimeout(() => saveUserProfile(null, true), 1800);
  }
});

// 7. इनपुट/सेलेक्ट बदलते ही ऑटो-सिंक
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
