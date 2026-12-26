// firebase-backend.js
// RedChilli: Final Complete Sync + Hide Own Card on Dashboard + "Preview My Card" Button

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

const PHOTO_SLOT_IDS = ["photoSlot1", "photoSlot2", "photoSlot3", "photoSlot4", "photoSlot5", "photoSlot6"];

const EXTRA_FIELD_MAP = {
  pronouns: ["profilePronouns", "pronouns"],
  relationshipGoal: ["profileIntent", "profileGoal", "relationshipGoal"],
  interests: ["profileInterests", "interests"],
  vibeTag: ["spotlightVibeTag", "vibeTag", "profileVibeTag"],
  cardFrame: ["cardAccentFrame", "cardFrame", "profileCardFrame"]
};

const DETAIL_LABELS = [
  "Looking for", "Open to...", "Open to", "Add languages", "Languages",
  "Zodiac", "Education", "Family Plans", "Communication Style",
  "Love Style", "Pets", "Drinking", "Smoking", "Workout", "Social Media"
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

function getFirstVal(idList) {
  for (const id of idList) {
    const el = getEl(id);
    if (el && el.value !== undefined) return el.value.trim();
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

function readProfileDetailsFromUI() {
  const details = {};
  const profileView = getEl("view-profile") || document;
  profileView.querySelectorAll("div, button, li").forEach((row) => {
    if (row.children.length < 2 || row.innerText.length > 200) return;
    const firstText = (row.children[0].innerText || "").trim();
    const matchedLabel = DETAIL_LABELS.find((l) => l.toLowerCase() === firstText.toLowerCase());
    if (matchedLabel) {
      const lastChild = row.children[row.children.length - 1];
      let val = (lastChild.innerText || "").trim().replace(/[›>]+$/, "").trim();
      if (val && val !== matchedLabel && val !== "Select") {
        details[matchedLabel.replace(/[^a-zA-Z0-9]/g, "_").toLowerCase()] = val;
      }
    }
  });
  return details;
}

function applyProfileDetailsToUI(details) {
  if (!details || typeof details !== "object") return;
  const profileView = getEl("view-profile") || document;
  profileView.querySelectorAll("div, button, li").forEach((row) => {
    if (row.children.length < 2 || row.innerText.length > 200) return;
    const firstText = (row.children[0].innerText || "").trim();
    const matchedLabel = DETAIL_LABELS.find((l) => l.toLowerCase() === firstText.toLowerCase());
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

// ⭐ 2. "Preview My Card" बटन और पॉप-अप (टेस्टिंग के लिए!)
function showMyCardPreview() {
  const d = window.currentUserProfile || {};
  const user = auth.currentUser;
  const photo = d.photoURL || (d.photos && d.photos.photoSlot1) || (user && user.photoURL) || "";
  const name = d.name || (user && user.displayName) || "Your Name";
  const age = d.age || "";
  const city = d.city || "City not set";
  const bio = d.bio || "No bio added yet";
  const photoCount = d.photos ? Object.keys(d.photos).length : 0;

  let modal = getEl("rcPreviewCardModal");
  if (modal) modal.remove();

  modal = document.createElement("div");
  modal.id = "rcPreviewCardModal";
  modal.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.75);z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;";
  modal.innerHTML = `
    <div style="background:#fff;border-radius:18px;max-width:340px;width:100%;overflow:hidden;box-shadow:0 20px 50px rgba(0,0,0,0.4);font-family:sans-serif;position:relative;">
      <button id="rcClosePreviewBtn" style="position:absolute;top:10px;right:10px;background:rgba(0,0,0,0.6);color:#fff;border:none;border-radius:50%;width:32px;height:32px;font-size:18px;cursor:pointer;z-index:2;">×</button>
      <div style="height:280px;background:#f3f4f6;display:flex;align-items:center;justify-content:center;overflow:hidden;">
        ${photo ? `<img src="${photo}" style="width:100%;height:100%;object-fit:cover;">` : `<span style="color:#6b7280;font-size:14px;">No Main Photo Uploaded</span>`}
      </div>
      <div style="padding:16px;color:#111827;">
        <h3 style="margin:0 0 4px;font-size:20px;">${name}${age ? `, ${age}` : ""}</h3>
        <div style="font-size:13px;color:#6b7280;margin-bottom:8px;">📍 ${city}</div>
        <p style="margin:0 0 12px;font-size:14px;color:#374151;line-height:1.4;">${bio}</p>
        <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:10px;padding:10px;font-size:12px;color:#991b1b;">
          <b>Firebase Sync Status:</b><br>
          ✅ Photos saved: ${photoCount}/6<br>
          ✅ Cover photo: ${d.coverPhoto ? "Yes" : "No"}<br>
          ✅ Coins: ${typeof d.coins === "number" ? d.coins : 0}
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(modal);

  modal.addEventListener("click", (ev) => {
    if (ev.target === modal || ev.target.id === "rcClosePreviewBtn") modal.remove();
  });
}

function injectPreviewButton() {
  const profileView = getEl("view-profile");
  if (!profileView || getEl("rcPreviewMyCardBtn")) return;

  const btn = document.createElement("button");
  btn.id = "rcPreviewMyCardBtn";
  btn.type = "button";
  btn.textContent = "👀 Preview My Card (Firebase Check)";
  btn.style.cssText = "display:block;width:100%;max-width:360px;margin:12px auto;padding:12px 16px;background:#e11d48;color:#fff;border:none;border-radius:12px;font-weight:600;font-size:14px;cursor:pointer;box-shadow:0 4px 12px rgba(225,29,72,0.3);";
  btn.addEventListener("click", showMyCardPreview);

  profileView.insertBefore(btn, profileView.firstChild);
}

// 3. Dashboard पर सिर्फ़ दूसरे यूज़र्स के कार्ड लोड करें (अपना कार्ड छुपेगा)
async function loadOtherUsersForCards(currentUid) {
  try {
    const snap = await getDocs(collection(db, "users"));
    const otherUsers = [];

    snap.forEach((docSnap) => {
      if (docSnap.id === currentUid) return; // ✅ खुद का कार्ड छुपाएँ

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

// 4. अपना प्रोफ़ाइल Firebase से लोड करें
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

    setVal("profileName", data.name || user.displayName || "");
    setVal("profileEmail", data.email || user.email || "");
    setVal("profileAge", data.age || "");
    setVal("profileGender", data.gender || "");
    setVal("profilePhone", data.phone || "");
    setVal("profileCity", data.city || "");
    setVal("profileBio", data.bio || "");

    Object.keys(EXTRA_FIELD_MAP).forEach((key) => {
      setFirstVal(EXTRA_FIELD_MAP[key], data[key]);
    });

    const headerPhoto = getEl("headerProfilePhoto");
    const headerInitials = getEl("headerProfileInitials");
    const mainPhoto = data.photoURL || (data.photos && data.photos.photoSlot1) || user.photoURL || "";
    if (headerPhoto && mainPhoto) {
      headerPhoto.src = mainPhoto;
      headerPhoto.style.display = "block";
      if (headerInitials) headerInitials.style.display = "none";
    }

    if (data.coverPhoto) {
      applyImageToElement(getEl("rcCoverStage123"), data.coverPhoto);
    }

    if (data.photos && typeof data.photos === "object") {
      PHOTO_SLOT_IDS.forEach((slotId) => {
        if (data.photos[slotId]) applyImageToElement(getEl(slotId), data.photos[slotId]);
      });
    }

    if (data.profileDetails) applyProfileDetailsToUI(data.profileDetails);

    if (typeof data.coins === "number") {
      window.coins = data.coins;
      ["#coinTop", "#coinStat", "#walletBalance"].forEach(s => {
        const e = document.querySelector(s);
        if (e) e.textContent = data.coins;
      });
    }

    window.currentUserProfile = data;
    window.rcCurrentUser = user;

    injectPreviewButton();
    await loadOtherUsersForCards(user.uid);
  } catch (err) {
    console.error("Error loading profile:", err);
  }
}

// 5. सब कुछ Firebase में सेव करें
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

    const profileDetails = readProfileDetailsFromUI();
    if (Object.keys(profileDetails).length > 0) profileData.profileDetails = profileDetails;
    if (coverPhoto) profileData.coverPhoto = coverPhoto;
    if (Object.keys(photos).length > 0) {
      profileData.photos = photos;
      if (photos.photoSlot1) profileData.photoURL = photos.photoSlot1;
    }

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
window.rcPreviewMyCard = showMyCardPreview;
window.rcLoadOtherUsers = () => auth.currentUser && loadOtherUsersForCards(auth.currentUser.uid);
