// firebase-backend.js
// RedChilli 100% FINAL Merged Backend: Cloudinary + Firestore Fallback + Two-Way Sync

import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  collection,
  getDocs,
  onSnapshot,
  query,
  where,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// 1. Firebase & Cloudinary Initialize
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

const CLOUDINARY_CLOUD_NAME = "deeysqlz";
const CLOUDINARY_UPLOAD_PRESET = "euk5uuf1";

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

window.rcDb = db;
window.rcAuth = auth;

const PHOTO_SLOT_IDS = [
  "photoSlot1",
  "photoSlot2",
  "photoSlot3",
  "photoSlot4",
  "photoSlot5",
  "photoSlot6"
];

const EXTRA_FIELD_MAP = {
  vibeTag: ["spotlightVibeTag", "vibeTag", "profileVibeTag"],
  cardFrame: ["cardAccentFrame", "cardFrame", "profileCardFrame"],
  pronouns: ["profilePronouns", "pronouns"],
  relationshipGoal: ["profileIntent", "profileGoal", "relationshipGoal"],
  interests: ["profileInterests", "interests"]
};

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

// इमेज स्लॉट से URL, Base64, या Blob पढ़ें (<img>, backgroundImage, और सीधे <input type="file"> से)
function readImageFromSlot(slotId) {
  const slot = getEl(slotId);
  if (!slot) return "";

  const img = slot.querySelector("img");
  if (img) {
    const rawSrc = img.getAttribute("src") || img.src || "";
    if (rawSrc && rawSrc !== window.location.href) {
      return img.src || rawSrc;
    }
  }

  const bg = slot.style.backgroundImage || window.getComputedStyle(slot).backgroundImage;
  if (bg && bg !== "none") {
    const match = bg.match(/url\(["']?(.*?)["']?\)/);
    if (match && match[1]) return match[1];
  }

  return "";
}

// इमेज स्लॉट में सही से <img> बनाएं और लगाएं
function applyImageToSlot(slotId, url) {
  const slot = getEl(slotId);
  if (!slot || !url) return;
  slot.querySelectorAll("img").forEach((el) => el.remove());
  const img = document.createElement("img");
  img.src = url;
  img.alt = slotId === "photoSlot1" ? "Main profile photo" : "Profile photo";
  img.style.cssText = "width:100%;height:100%;object-fit:cover;object-position:center;display:block;";
  slot.insertBefore(img, slot.firstChild);
  if (slotId === "photoSlot1") slot.classList.add("profile-photo-main");
  const label = slot.querySelector("label");
  if (label) label.textContent = "";
}

// Cover Photo पढ़ें और लगाएं
function readCoverPhoto() {
  const stage = getEl("rcCoverStage123");
  if (!stage) return "";
  const cssVar = stage.style.getPropertyValue("--rc-shared-cover") || "";
  if (cssVar) {
    const match = cssVar.match(/url\(["']?(.*?)["']?\)/);
    if (match && match[1]) return match[1];
  }
  try {
    const saved = localStorage.getItem("rc_shared_cover_123_v1") || "";
    const match = saved.match(/url\(["']?(.*?)["']?\)/);
    if (match && match[1]) return match[1];
  } catch (_) {}
  return "";
}

function applyCoverPhoto(url) {
  const stage = getEl("rcCoverStage123");
  if (!stage || !url) return;
  const cssVal = url.startsWith("url(") ? url : `url("${url}")`;
  stage.style.setProperty("--rc-shared-cover", cssVal);
  try {
    localStorage.setItem("rc_shared_cover_123_v1", cssVal);
  } catch (_) {}
}

// इमेज को छोटा (compress) करने का हेल्पर (Fallback के लिए)
async function compressImageToDataUrl(src, maxWidth = 480, quality = 0.58) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const scale = Math.min(1, maxWidth / img.width);
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => resolve("");
    img.src = src;
  });
}

// blob: को base64 में बदलें
async function blobUrlToDataUrl(blobUrl) {
  const res = await fetch(blobUrl);
  const blob = await res.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

// पहले Cloudinary पर अपलोड करें; अगर फेल हो तो Compress करके Firestore में सेव करें
async function uploadPhotoSmart(pathName, dataUrl, maxWidth = 480, quality = 0.58) {
  if (!dataUrl) return "";

  // अगर पहले से ही https:// लिंक है तो सीधे लौटा दें
  if (dataUrl.startsWith("http://") || dataUrl.startsWith("https://")) {
    return dataUrl;
  }

  let finalFile = dataUrl;
  if (dataUrl.startsWith("blob:")) {
    try {
      finalFile = await blobUrlToDataUrl(dataUrl);
    } catch (_) {}
  }

  // [Step 1] Cloudinary Upload
    try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);

    const formData = new FormData();
    formData.append("file", finalFile);
    formData.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);
    formData.append("folder", "redchilli_users");

    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`,
      { method: "POST", body: formData, signal: controller.signal }
    );
    clearTimeout(timeoutId);

    const json = await res.json();

    if (json && json.secure_url) {
      console.log(`[RedChilli] ${pathName} uploaded to Cloudinary OK`);
      return json.secure_url;
    } else {
      console.warn(`[RedChilli] Cloudinary rejected ${pathName}, using Firestore fallback:`, json);
    }
  } catch (err) {
    console.warn(`[RedChilli] Cloudinary failed/timeout for ${pathName}, using Firestore fallback:`, err);
  }

  // [Step 2] Fallback: Compress करके सीधे Firestore में सेव करें ताकि photos: {} खाली न रहे
  const compressed = await compressImageToDataUrl(finalFile, maxWidth, quality);
  return compressed || "";
}

// Profile Strength (0% से 100%) अपडेट करें
function updateProfileStrengthUI(data) {
  const bar = getEl("profileStrengthBar");
  const pct = getEl("profileStrengthPercent");
  const txt = getEl("profileStrengthText");
  if (!bar && !pct && !txt) return;

  let filled = 0;
  const total = 26;

  if (data.name && data.name !== "Chilli") filled++;
  if (data.email) filled++;
  if (data.age) filled++;
  if (data.pronouns) filled++;
  if (data.relationshipGoal) filled++;
  if (data.city) filled++;
  if (data.bio) filled++;
  if (data.interests) filled++;
  if (data.gender) filled++;
  if (data.phone) filled++;
  if (data.coverPhoto) filled++;

  if (data.photos) {
    PHOTO_SLOT_IDS.forEach((id) => { if (data.photos[id]) filled++; });
  }
  if (data.profileDetails && typeof data.profileDetails === "object") {
    Object.values(data.profileDetails).forEach((val) => {
      if (Array.isArray(val) && val.length > 0) filled++;
      else if (typeof val === "string" && val.trim() !== "") filled++;
    });
  }

  const clamped = Math.min(filled, total);
  const percent = Math.round((clamped / total) * 100);
  if (bar) bar.style.width = percent + "%";
  if (pct) pct.textContent = percent + "%";
  if (txt) txt.textContent = `${clamped}/${total} profile details completed (${total - clamped} left)`;
}

// 2. Dashboard पर सिर्फ़ दूसरे यूज़र्स के कार्ड दिखाएं
let unsubscribeUsersCards = null;

function loadOtherUsersForCards(currentUid) {
  if (unsubscribeUsersCards) {
    unsubscribeUsersCards();
    unsubscribeUsersCards = null;
  }

  unsubscribeUsersCards = onSnapshot(collection(db, "users"), (snap) => {
    const otherUsers = [];

    snap.forEach((docSnap) => {
      if (docSnap.id === currentUid) return;

      const d = docSnap.data() || {};
      const mainPhoto = d.photoURL || (d.photos && d.photos.photoSlot1) || "";
      const tags = typeof d.interests === "string"
        ? d.interests.split(",").map((t) => t.trim()).filter(Boolean)
        : (Array.isArray(d.interests) ? d.interests : []);

      const isOnline = Boolean(d.isOnline || String(d.status || "").toLowerCase() === "online");

      otherUsers.push({
        id: docSnap.id,
        name: d.name || "Member",
        age: d.age || "",
        gender: d.gender || "",
        city: d.city || "",
        bio: d.bio || "Good conversations & new vibes",
        cover: d.coverPhoto || "",
        photo: mainPhoto,
        photos: d.photos
          ? Object.values(d.photos).filter(Boolean)
          : (mainPhoto ? [mainPhoto] : []),
        tags: tags.slice(0, 3),
        intent: d.relationshipGoal || "",
        pronouns: d.pronouns || "",
        details: d.profileDetails || {},
        verified: Boolean(d.verified),
        plan: d.plan || "Free",
        isVip: d.plan === "VIP" || d.plan === "vip",
        vipThemeOn: Boolean(d.vipThemeOn),
        customAccent: d.customAccent || "none",
        customTag: d.customTag || "",
        isBoosted: Boolean(d.isBoosted),
        isOnline,
        status: isOnline ? "online" : "offline"
      });
    });

    window.rcFirebaseProfiles = otherUsers;

    if (typeof window.renderDashboard === "function") {
      window.renderDashboard();
    } else {
      const root1 = getEl("dashboardPeople");
      const root2 = getEl("dashboardPeopleRow2");
      if (typeof window.personCard === "function") {
        if (root1) {
          root1.innerHTML = otherUsers.length
            ? otherUsers.map((p) => window.personCard(p, "discover")).join("")
            : '<div class="empty">अभी कोई अन्य यूज़र उपलब्ध नहीं है।</div>';
          if (typeof window.bindCards === "function") window.bindCards(root1);
        }
        if (root2) {
          root2.innerHTML = [...otherUsers].reverse().map((p) => window.personCard(p, "discover")).join("");
          if (typeof window.bindCards === "function") window.bindCards(root2);
        }
      }
    }
  }, (err) => {
    console.error("Error listening to other users:", err);
  });
}


// 3. अपना प्रोफ़ाइल Firebase से लोड करें (Real-Time onSnapshot के साथ)
let unsubscribeMyProfile = null;

async function loadUserProfile(user) {
  if (!user) return;
  try {
    const userRef = doc(db, "users", user.uid);
    const snap = await getDoc(userRef);

    // अगर बिल्कुल नया यूज़र है तो Firestore में नई एंट्री बनाएं
    if (!snap.exists()) {
      const newData = {
        uid: user.uid,
        name: user.displayName || "New User",
        email: user.email || "",
        photoURL: user.photoURL || "",
        coins: 100,
        plan: "Free",
        profileCompleted: false, // नया यूज़र -> पॉप-अप दिखेगा
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };
      await setDoc(userRef, newData, { merge: true });
    }

    // अपनी प्रोफ़ाइल पर रियल-टाइम onSnapshot लगाएं (VIP/Coins/Profile तुरंत अपडेट होंगे)
    if (unsubscribeMyProfile) {
      unsubscribeMyProfile();
      unsubscribeMyProfile = null;
    }

    unsubscribeMyProfile = onSnapshot(userRef, (docSnap) => {
      if (!docSnap.exists()) return;
      const data = docSnap.data() || {};

      // [1] Profile Customization & Basic Info
      setFirstVal(EXTRA_FIELD_MAP.vibeTag, data.vibeTag);
      setFirstVal(EXTRA_FIELD_MAP.cardFrame, data.cardFrame);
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

      // [2] Cover Photo & 6 Photos
      if (data.coverPhoto) applyCoverPhoto(data.coverPhoto);
      if (data.photos && typeof data.photos === "object") {
        PHOTO_SLOT_IDS.forEach((slotId) => {
          if (data.photos[slotId]) applyImageToSlot(slotId, data.photos[slotId]);
        });
      } else if (data.photoURL || user.photoURL) {
        applyImageToSlot("photoSlot1", data.photoURL || user.photoURL);
      }

      // [3] Header Profile Photo Icon
      const mainPhoto = data.photoURL || (data.photos && data.photos.photoSlot1) || user.photoURL || "";
      if (typeof window.updateHeaderProfilePhoto === "function") {
        window.updateHeaderProfilePhoto(mainPhoto);
      } else {
        const headerPhoto = getEl("headerProfilePhoto");
        const headerInitials = getEl("headerProfileInitials");
        if (headerPhoto && mainPhoto) {
          headerPhoto.src = mainPhoto;
          headerPhoto.style.display = "block";
          if (headerInitials) headerInitials.style.display = "none";
        }
      }

      // [4] Profile Details
      if (data.profileDetails && typeof data.profileDetails === "object") {
        window.profileSelections = window.profileSelections || {};
        Object.keys(data.profileDetails).forEach((key) => {
          const val = data.profileDetails[key];
          window.profileSelections[key] = Array.isArray(val) ? val : String(val).split(",").map((s) => s.trim()).filter(Boolean);
        });
        if (typeof window.renderProfileOptions === "function") {
          window.renderProfileOptions();
        }
      }

      // [5] Coins
      if (typeof data.coins === "number") {
        window.coins = data.coins;
        ["#coinTop", "#coinStat", "#walletBalance"].forEach((s) => {
          const e = document.querySelector(s);
          if (e) e.textContent = data.coins;
        });
      }

      window.currentUserProfile = data;
      window.rcCurrentUser = user;

      if (typeof window.syncStandaloneProfileTheme === "function") {
        window.syncStandaloneProfileTheme(data);
      }

      updateProfileStrengthUI(data);
       if (typeof window.calculateAndRenderProfileStrength === "function") {
        window.calculateAndRenderProfileStrength(data);
      }
     
            if (data.profileCompleted) {
        const pModal = document.getElementById("profilePromptModal");
        if (pModal) {
          pModal.style.display = "none";
          pModal.classList.remove("show", "active", "open");
        }
      }
    });

    await loadOtherUsersForCards(user.uid);
  } catch (err) {
    console.error("Error loading profile:", err);
  }
}


// 4. सब कुछ Cloudinary + Firestore में सेव करें
async function saveUserProfile(e, isAutoSync = false) {
  if (e && typeof e.preventDefault === "function") e.preventDefault();
  const user = auth.currentUser;
  if (!user) {
    if (!isAutoSync && typeof window.toast === "function") window.toast("Please log in first!");
    return;
  }

  const saveBtn = !isAutoSync ? getEl("saveProfile") : null;
  const oldText = saveBtn ? saveBtn.textContent : "Save profile";
  if (saveBtn) { saveBtn.disabled = true; saveBtn.textContent = "Saving..."; }

  try {
    // 1. सभी 6 फ़ोटो Cloudinary पर अपलोड करें (Fallback: Compress to Firestore)
        const photoPromises = [];
    for (let i = 1; i <= 6; i++) {
      const slotId = `photoSlot${i}`;
      const rawImg = readImageFromSlot(slotId);
      if (rawImg) {
        photoPromises.push(
          uploadPhotoSmart(slotId, rawImg, 480, 0.58).then((readyImg) => ({ slotId, readyImg }))
        );
      }
    }

    const rawCover = readCoverPhoto();
    const coverPromise = rawCover
      ? uploadPhotoSmart("coverPhoto", rawCover, 720, 0.58)
      : Promise.resolve("");

    const [uploadedPhotos, coverPhoto] = await Promise.all([
      Promise.all(photoPromises),
      coverPromise
    ]);

    const photos = {};
    uploadedPhotos.forEach(({ slotId, readyImg }) => {
      if (readyImg) photos[slotId] = readyImg;
    });

    // 2. सारा डेटा इकट्ठा करें
    const profileDetailsData = window.profileSelections && typeof window.profileSelections === "object"
      ? { ...window.profileSelections }
      : {};

    const finalMainPhoto = photos.photoSlot1 || (window.currentUserProfile && window.currentUserProfile.photoURL) || user.photoURL || "";

    const profileData = {
      vibeTag: getFirstVal(EXTRA_FIELD_MAP.vibeTag),
      cardFrame: getFirstVal(EXTRA_FIELD_MAP.cardFrame),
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
      coverPhoto: coverPhoto || (window.currentUserProfile && window.currentUserProfile.coverPhoto) || "",
      photoURL: finalMainPhoto,
      photos: {
        ...(window.currentUserProfile && window.currentUserProfile.photos ? window.currentUserProfile.photos : {}),
        ...photos
      },
      profileDetails: profileDetailsData,
      uid: user.uid,
     profileCompleted: true,
      updatedAt: serverTimestamp()
    };

    await setDoc(doc(db, "users", user.uid), profileData, { merge: true });
    window.currentUserProfile = { ...(window.currentUserProfile || {}), ...profileData };

    if (typeof window.updateHeaderProfilePhoto === "function") {
      window.updateHeaderProfilePhoto(finalMainPhoto);
    }
    updateProfileStrengthUI(window.currentUserProfile);
       if (typeof window.calculateAndRenderProfileStrength === "function") {
      window.calculateAndRenderProfileStrength(window.currentUserProfile);
    }
 


 if (!isAutoSync) {
      if (typeof window.toast === "function") window.toast("✅ Profile & all 6 photos saved!");
      else alert("✅ Your complete profile and all 6 photos have been saved!");
    }
  } catch (err) {
    console.error("Error saving profile:", err);
    if (!isAutoSync) {
      if (typeof window.toast === "function") window.toast("Error saving profile: " + err.message);
      else alert("Trouble saving profile: " + err.message);
    }
  } finally {
    if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = oldText; }
  }
}

// 5. Auto-Load & Auto-Sync Listeners
onAuthStateChanged(auth, (user) => {
  if (user) loadUserProfile(user);
});

let autoSyncTimer;
function triggerAutoSync(delay = 1200) {
  clearTimeout(autoSyncTimer);
  autoSyncTimer = setTimeout(() => saveUserProfile(null, true), delay);
}

document.addEventListener("click", (e) => {
  if (!e.target) return;
  if (e.target.id === "saveProfile" || e.target.closest("#saveProfile")) {
    saveUserProfile(e, false);
  } else if (
    e.target.closest("#profileModalSave") ||
    e.target.closest(".rc-tpl-choose-btn")
  ) {
    triggerAutoSync(800);
  }
});

document.addEventListener("input", (e) => {
  if (e.target && e.target.closest("#view-profile")) triggerAutoSync(1200);
});
document.addEventListener("change", (e) => {
  if (!e.target) return;
  if (
    e.target.closest("#view-profile") ||
    e.target.id === "rcCoverFileInput" ||
    e.target.matches("[data-photo-index]")
  ) {
    triggerAutoSync(1500);
  }
});

window.rcSaveUserProfile = saveUserProfile;
window.rcLoadOtherUsers = () => auth.currentUser && loadOtherUsersForCards(auth.currentUser.uid);



// 100% Firestore (No localStorage)
async function saveUserThemeSettings({ plan, vipThemeOn, customAccent, customTag } = {}) {
  const user = auth.currentUser;
  if (!user) return;

  const payload = {};
  if (plan !== undefined) payload.plan = String(plan).trim();
  if (vipThemeOn !== undefined) payload.vipThemeOn = Boolean(vipThemeOn);
  if (customAccent !== undefined) payload.customAccent = String(customAccent).trim();
  if (customTag !== undefined) payload.customTag = String(customTag).trim();

  if (Object.keys(payload).length === 0) return;

  try {
    payload.updatedAt = serverTimestamp();
    await setDoc(doc(db, "users", user.uid), payload, { merge: true });
    window.currentUserProfile = { ...(window.currentUserProfile || {}), ...payload };

    if (typeof window.syncStandaloneProfileTheme === "function") {
      window.syncStandaloneProfileTheme(window.currentUserProfile);
    }
    console.log("[RedChilli] Theme saved to Firestore:", payload);
  } catch (err) {
    console.error("Error saving theme settings:", err);
  }
}

window.rcSaveThemeSettings = saveUserThemeSettings;

window.rcSaveCoins = async function(newCoins) {
  const user = auth.currentUser;
  if (!user || typeof newCoins !== "number") return;
  try {
    await setDoc(doc(db, "users", user.uid), {
      coins: newCoins,
      updatedAt: serverTimestamp()
    }, { merge: true });
    if (window.currentUserProfile) window.currentUserProfile.coins = newCoins;
  } catch (err) {
    console.error("Error saving coins:", err);
  }
};

// =========================================================
// 6. REAL FIREBASE ONLINE / OFFLINE PRESENCE SYNC
// =========================================================
async function setUserOnlineStatus(isOnline) {
  const user = auth.currentUser;
  if (!user) return;
  try {
    await setDoc(doc(db, "users", user.uid), {
      isOnline: Boolean(isOnline),
      status: isOnline ? "online" : "offline",
      lastSeen: serverTimestamp()
    }, { merge: true });

    if (window.currentUserProfile) {
      window.currentUserProfile.isOnline = Boolean(isOnline);
      window.currentUserProfile.status = isOnline ? "online" : "offline";
    }
    if (window.profileSchema) {
      window.profileSchema.isOnline = Boolean(isOnline);
      window.profileSchema.status = isOnline ? "online" : "offline";
    }
  } catch (err) {
    console.warn("[RedChilli] Presence update failed:", err);
  }
}

window.rcSetOnlineStatus = setUserOnlineStatus;

onAuthStateChanged(auth, (user) => {
  if (user) {
    setUserOnlineStatus(true);
  }
});

// जब टैब बैकग्राउंड में जाए या वापस आए
document.addEventListener("visibilitychange", () => {
  if (!auth.currentUser) return;
  setUserOnlineStatus(document.visibilityState === "visible");
});

// जब पेज बंद हो या रिफ्रेश हो
window.addEventListener("beforeunload", () => {
  if (auth.currentUser) setUserOnlineStatus(false);
});
window.addEventListener("pagehide", () => {
  if (auth.currentUser) setUserOnlineStatus(false);
});



// =========================================================
// 7. REAL FIREBASE LIKES & MATCHES SYNC
// =========================================================

// [A] किसी यूज़र को Like करने का असली फ़ंक्शन
window.rcSendLike = async function (targetUser) {
  const user = auth.currentUser;
  if (!user || !targetUser || !targetUser.id) return;

  const myUid = user.uid;
  const targetUid = String(targetUser.id).trim();
  if (myUid === targetUid) return; // खुद को लाइक नहीं कर सकते

  try {
    // 1. Firestore के 'likes' कलेक्शन में अपना लाइक सेव करें
    const likeId = `${myUid}_${targetUid}`;
    await setDoc(doc(db, "likes", likeId), {
      fromUid: myUid,
      toUid: targetUid,
      fromName: window.currentUserProfile?.name || user.displayName || "Member",
      fromPhoto: window.currentUserProfile?.photoURL || user.photoURL || "",
      createdAt: serverTimestamp()
    }, { merge: true });

    // 2. चेक करें कि क्या सामने वाले (targetUid) ने भी पहले से हमें Like किया हुआ है?
    const reverseLikeId = `${targetUid}_${myUid}`;
    const reverseSnap = await getDoc(doc(db, "likes", reverseLikeId));

    if (reverseSnap.exists()) {
      // 🎉 दोनों ने एक-दूसरे को लाइक किया -> असली MATCH बन गया!
      const matchId = [myUid, targetUid].sort().join("_");
      await setDoc(doc(db, "matches", matchId), {
        users: [myUid, targetUid],
        createdAt: serverTimestamp(),
        lastMessage: "",
        updatedAt: serverTimestamp()
      }, { merge: true });

      if (typeof window.toast === "function") {
        window.toast(`🎉 It's a Match with ${targetUser.name || "them"}!`);
      }
      console.log("[RedChilli] REAL MATCH created:", matchId);
    } else {
      if (typeof window.toast === "function") {
        window.toast(`❤️ Liked ${targetUser.name || "profile"}!`);
      }
    }
  } catch (err) {
    console.error("[RedChilli] Error sending like:", err);
  }
};

// [B] रियल-टाइम में अपने असली Likes और Matches लोड करें
let unsubMyLikes = null;
let unsubMyMatches = null;

function listenToMyLikesAndMatches(myUid) {
  if (!myUid) return;

  if (unsubMyLikes) unsubMyLikes();
  if (unsubMyMatches) unsubMyMatches();

  // 1. जिन्होंने मुझे Like किया है (toUid === myUid)
  unsubMyLikes = onSnapshot(query(collection(db, "likes"), where("toUid", "==", myUid)), (snap) => {

    const incomingLikes = [];
    const allProfiles = Array.isArray(window.rcFirebaseProfiles) ? window.rcFirebaseProfiles : [];

    snap.forEach((docSnap) => {
      const d = docSnap.data() || {};
      if (d.toUid === myUid) {
        const foundProfile = allProfiles.find((p) => p.id === d.fromUid);
        if (foundProfile) {
          incomingLikes.push(foundProfile);
        } else {
          incomingLikes.push({
            id: d.fromUid,
            name: d.fromName || "Member",
            photo: d.fromPhoto || "",
            age: "",
            city: "",
            bio: "Liked your profile",
            tags: []
          });
        }
      }
    });

    window.likes = incomingLikes;
    try { localStorage.setItem("rc_final_likes_v1", JSON.stringify(incomingLikes)); } catch (_) {}

    // डैशबोर्ड पर Likes का नंबर अपडेट करें
    document.querySelectorAll("#likeStat, .like-count").forEach((el) => {
      el.textContent = incomingLikes.length;
    });
    if (typeof window.renderDashboard === "function") window.renderDashboard();
    
    if (typeof window.renderConnections === "function") window.renderConnections();
  });

  // 2. मेरे असली Matches (users array में मेरा uid हो)
  unsubMyMatches = onSnapshot(query(collection(db, "matches"), where("users", "array-contains", myUid)), (snap) => {

    const myMatches = [];
    const allProfiles = Array.isArray(window.rcFirebaseProfiles) ? window.rcFirebaseProfiles : [];

    snap.forEach((docSnap) => {
      const d = docSnap.data() || {};
      if (Array.isArray(d.users) && d.users.includes(myUid)) {
        const otherUid = d.users.find((u) => u !== myUid);
        const foundProfile = allProfiles.find((p) => p.id === otherUid);
        if (foundProfile) myMatches.push(foundProfile);
      }
    });

    window.matches = myMatches;
    try { localStorage.setItem("rc_final_matches_v1", JSON.stringify(myMatches)); } catch (_) {}

    // डैशबोर्ड पर Matches का नंबर अपडेट करें
    document.querySelectorAll("#matchStat, .match-count").forEach((el) => {
      el.textContent = myMatches.length;
    });
    if (typeof window.renderDashboard === "function") window.renderDashboard();
    
    if (typeof window.renderConnections === "function") window.renderConnections();
  });
}

// लॉग इन होते ही Likes & Matches सुनना शुरू करें
onAuthStateChanged(auth, (user) => {
  if (user) {
    setTimeout(() => listenToMyLikesAndMatches(user.uid), 1000);
  }
});



// BECOME A PROVIDER FIREBASE LIVE ONLINE SYSTEM UPGRADE AUTO SYNC jodna --//
//  BECOME A PROVIDER (DIRECT FIRESTORE v10 SYNC)
// ==================================================

const CLOUDINARY_KYC_URL = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/auto/upload`;

async function uploadProviderFile(file) {
  if (!file) return "";
  const fd = new FormData();
  fd.append("file", file);
  fd.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);
  fd.append("folder", "redchilli_provider_kyc");
  const res = await fetch(CLOUDINARY_KYC_URL, { method: "POST", body: fd });
  const json = await res.json();
  return json && json.secure_url ? json.secure_url : "";
}

function getOrCreateReviewBanner() {
  let banner = document.getElementById("rcProviderStatusGate");
  if (!banner) {
    banner = document.createElement("div");
    banner.id = "rcProviderStatusGate";
    banner.style.cssText =
      "display:none;max-width:680px;margin:20px auto;padding:28px 22px;border-radius:16px;background:#fff;box-shadow:0 8px 28px rgba(0,0,0,0.08);text-align:center;font-family:inherit;";
    const anchor =
      document.getElementById("providerDashboardSection") ||
      document.getElementById("providerFormContainer");
    if (anchor && anchor.parentNode) {
      anchor.parentNode.insertBefore(banner, anchor);
    } else {
      document.body.appendChild(banner);
    }
  }
  return banner;
}

function showProviderSection(section, data = null) {
  const hero = document.getElementById("providerBannerHero");
  const form = document.getElementById("providerFormContainer");
  const dash = document.getElementById("providerDashboardSection");
  const gate = getOrCreateReviewBanner();

  if (hero) hero.style.display = section === "hero" ? "block" : "none";
  if (form) form.style.display = section === "form" ? "block" : "none";
  if (dash) dash.style.display = section === "dash" ? "block" : "none";

  if (section === "pending" || section === "rejected") {
    const isRejected = section === "rejected";
    const code = data?.providerCode || "RC-PROV-PENDING";
    const kycName = data?.kycDocName || "Uploaded";
    const note =
      data?.adminNote ||
      (isRejected
        ? "Please review your details and re-submit your application."
        : "Our admin team is reviewing your profile and KYC document. Verification usually takes 24–48 hours. Your dashboard will unlock automatically once approved.");

    gate.style.display = "block";
    gate.style.border = isRejected ? "2px solid #ef5350" : "2px solid #ffb300";
    gate.innerHTML = `
      <div style="font-size:44px;margin-bottom:10px;">${isRejected ? "⚠️" : "⏳"}</div>
      <h2 style="margin:0 0 8px;color:${isRejected ? "#c62828" : "#e65100"};font-size:22px;">
        ${isRejected ? "Action Required / Application Rejected" : "Application Under Review"}
      </h2>
      <div style="display:inline-block;padding:6px 14px;border-radius:999px;background:${isRejected ? "#ffebee" : "#fff8e1"};color:${isRejected ? "#c62828" : "#e65100"};font-weight:700;font-size:13px;margin-bottom:14px;">
        ID: ${code} · Status: ${(data?.status || "pending").toUpperCase()}
      </div>
      <p style="margin:0 auto 14px;max-width:480px;color:#444;font-size:14px;line-height:1.6;">
        ${note}
      </p>
      <div style="font-size:12px;color:#777;margin-bottom:18px;">
        KYC File: <strong>${kycName}</strong>
      </div>
      <button id="rcEditResubmitBtn" type="button" style="background:#c62828;color:#fff;border:none;padding:11px 22px;border-radius:10px;font-weight:700;font-size:14px;cursor:pointer;">
        ${isRejected ? "Edit & Re-submit Application" : "Edit Submitted Details"}
      </button>
    `;
  } else {
    gate.style.display = "none";
  }
}

function listenToProviderDoc(uid) {
  if (!uid) return;
  onSnapshot(doc(db, "providers", uid), (snap) => {
    if (!snap.exists()) {
      showProviderSection("hero");
      return;
    }

    const d = snap.data() || {};
    const status = String(d.status || "pending").toLowerCase();

    // Update permanent RC-PROV ID wherever shown on the dashboard
    const idEl = document.getElementById("providerProfileId");
    if (idEl && d.providerCode) {
      idEl.textContent = `${d.providerCode} · Status: ${status.toUpperCase()}`;
    }

    // Strict Cashfree-style Approval Gate
    if (status === "approved") {
      showProviderSection("dash", d);

      const statusText = document.getElementById("providerStatusText");
      const toggleBtn = document.getElementById("toggleOnlineBtn");
      const isOnline = d.isOnline === true;
      if (statusText) {
        statusText.textContent = isOnline
          ? "● Online & Receiving Requests"
          : "● Offline - Not Receiving Requests";
        statusText.style.color = isOnline ? "#2e7d32" : "#777";
      }
      if (toggleBtn) {
        toggleBtn.textContent = isOnline ? "Go Offline" : "Go Online";
        toggleBtn.style.background = isOnline ? "#2e7d32" : "#c62828";
      }
    } else if (status === "rejected" || status === "needs_info") {
      showProviderSection("rejected", d);
    } else {
      showProviderSection("pending", d);
    }
  });
}

document.addEventListener("click", async (e) => {
  // Edit / Re-submit button inside the Review Gate
  if (e.target.closest("#rcEditResubmitBtn")) {
    showProviderSection("form");
    return;
  }

  // Submit Provider Application
  const submitBtn = e.target.closest("#submitProviderApp");
  if (submitBtn) {
    e.preventDefault();
    const user = auth.currentUser;
    if (!user) return;

    const agree = document.getElementById("agreeCompliance")?.checked;
    if (!agree) {
      if (typeof window.toast === "function")
        window.toast("Please check the 18+ and Terms box.");
      return;
    }

    const oldText = submitBtn.textContent;
    submitBtn.disabled = true;
    submitBtn.textContent = "Submitting...";

    try {
      const ref = doc(db, "providers", user.uid);
      const existingSnap = await getDoc(ref);
      const existingData = existingSnap.exists() ? existingSnap.data() : {};

      // Generate permanent 10-character RC-PROV ID only once
      const providerCode =
        existingData.providerCode ||
        `RC-PROV-${user.uid.slice(0, 10).toUpperCase()}`;

      const photoInput =
        document.getElementById("providerPhotoInput") ||
        document.querySelector('#providerFormContainer input[type="file"][accept*="image"]');
      const kycInput = document.getElementById("providerKyc");

      const verificationPhotoUrl =
        photoInput && photoInput.files?.[0]
          ? await uploadProviderFile(photoInput.files[0])
          : existingData.verificationPhotoUrl ||
            window.currentUserProfile?.photoURL ||
            user.photoURL ||
            "";

      const kycFile = kycInput && kycInput.files?.[0] ? kycInput.files[0] : null;
      const kycDocName = kycFile ? kycFile.name : existingData.kycDocName || "";
      const kycDocUrl = kycFile
        ? await uploadProviderFile(kycFile)
        : existingData.kycDocUrl || "";

      await setDoc(
        ref,
        {
          uid: user.uid,
          providerCode,
          email: user.email || "",
          name: window.currentUserProfile?.name || user.displayName || "Provider",
          agreeCompliance: true,
          verificationPhotoUrl,
          kycDocName,
          kycDocUrl,
          services: {
            audio: !!document.getElementById("serviceAudio")?.checked,
            video: !!document.getElementById("serviceVideo")?.checked,
            chat: !!document.getElementById("serviceChat")?.checked
          },
          rates: {
            audio: Number(document.getElementById("audioRate")?.value || 20),
            video: Number(document.getElementById("videoRate")?.value || 50)
          },
          status: "pending",
          isOnline: false,
          availableBalance: Number(existingData.availableBalance || 0),
          platformFeeTotal: Number(existingData.platformFeeTotal || 0),
          totalWithdrawn: Number(existingData.totalWithdrawn || 0),
          updatedAt: serverTimestamp()
        },
        { merge: true }
      );

      if (typeof window.toast === "function")
        window.toast("Application submitted! Waiting for Admin approval.");
    } catch (err) {
      console.error("[RedChilli] Provider save error:", err);
      if (typeof window.toast === "function")
        window.toast("Error: " + err.message);
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = oldText;
    }
    return;
  }

  // Go Online / Go Offline Toggle (only works when approved)
  const toggleBtn = e.target.closest("#toggleOnlineBtn");
  if (toggleBtn) {
    const user = auth.currentUser;
    if (!user) return;
    const ref = doc(db, "providers", user.uid);
    const snap = await getDoc(ref);
    if (!snap.exists() || snap.data().status !== "approved") return;
    const nextState = !(snap.data().isOnline === true);
    await setDoc(
      ref,
      { isOnline: nextState, updatedAt: serverTimestamp() },
      { merge: true }
    );
    if (typeof window.toast === "function")
      window.toast(nextState ? "You are now Online!" : "You are now Offline.");
  }
});

onAuthStateChanged(auth, (user) => {
  if (user) listenToProviderDoc(user.uid);
});


// =========================================================
// 9. ADMIN PANEL: PDF LINK + CONFIRM & SAVE FIRESTORE SYNC
// =========================================================
window.openProviderKycPdf = async function (uid) {
  if (!uid) return;
  try {
    const snap = await getDoc(doc(db, "providers", uid));
    if (!snap.exists()) {
      if (typeof window.toast === "function")
        window.toast("Provider record not found in Firestore.");
      return;
    }
    const url = snap.data()?.kycDocUrl;
    if (url) {
      window.open(url, "_blank", "noopener,noreferrer");
    } else if (typeof window.toast === "function") {
      window.toast("No KYC file URL found for this provider.");
    }
  } catch (err) {
    console.error("[RedChilli Admin] PDF open error:", err);
  }
};

window.saveAdminProviderDecision = async function ({ uid, dropdownValue, note }) {
  if (!uid) {
    if (typeof window.toast === "function")
      window.toast("Missing provider UID.");
    return;
  }

  // Map your Admin Dropdown text to exact Firestore status
  const raw = String(dropdownValue || "").toLowerCase();
  let status = "pending";
  if (raw.includes("verified") || raw.includes("approved")) {
    status = "approved";
  } else if (raw.includes("suspended") || raw.includes("reject") || raw.includes("hold")) {
    status = "rejected";
  }

  try {
    await setDoc(
      doc(db, "providers", uid),
      {
        status,
        adminNote: String(note || "").trim(),
        reviewedAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      },
      { merge: true }
    );

    if (typeof window.toast === "function") {
      window.toast(`Provider status saved: ${status.toUpperCase()}`);
    }
  } catch (err) {
    console.error("[RedChilli Admin] Save status error:", err);
    if (typeof window.toast === "function")
      window.toast("Failed to update Firestore: " + err.message);
  }
};


