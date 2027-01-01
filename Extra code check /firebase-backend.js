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



//*-- BECOME A PROVIDER FIREBASE LIVE ONLINE SYSTEM UPGRADE AUTO SYNC jodna-->
(() => {
  "use strict";

  const CLOUDINARY_CLOUD_NAME = "deeysqlz";
  const CLOUDINARY_UPLOAD_PRESET = "euk5uuf1";

  function getDb() {
    if (typeof firebase === "undefined" || !firebase.firestore) return null;
    return firebase.firestore();
  }

  function getCurrentUser() {
    if (typeof firebase === "undefined" || !firebase.auth) return null;
    return firebase.auth().currentUser;
  }

  function notify(msg) {
    if (typeof toast === "function") toast(msg);
    else alert(msg);
  }

  function showSection(sectionId) {
    const hero = document.getElementById("providerBannerHero");
    const form = document.getElementById("providerFormContainer");
    const dash = document.getElementById("providerDashboardSection");
    if (hero) hero.style.display = sectionId === "hero" ? "block" : "none";
    if (form) form.style.display = sectionId === "form" ? "block" : "none";
    if (dash) dash.style.display = sectionId === "dash" ? "block" : "none";
  }

  // Upload image/PDF file to Cloudinary and return secure_url
  async function uploadFileToCloudinary(file) {
    if (!file) return "";
    const formData = new FormData();
    formData.append("file", file);
    formData.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);
    formData.append("folder", "redchilli_provider_kyc");

    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/auto/upload`,
      { method: "POST", body: formData }
    );
    const json = await res.json();
    if (!json || !json.secure_url) {
      throw new Error("File upload failed.");
    }
    return json.secure_url;
  }

  let unsubProvider = null;

  // Real-time sync for Provider Dashboard
  function listenProviderState() {
    const user = getCurrentUser();
    const db = getDb();
    if (!user || !db) return;

    if (unsubProvider) {
      unsubProvider();
      unsubProvider = null;
    }

    unsubProvider = db.collection("providers").doc(user.uid).onSnapshot((doc) => {
      if (!doc.exists) {
        showSection("hero");
        return;
      }

      const data = doc.data() || {};
      showSection("dash");

      // Name & Verification Badge
      const nameEl = document.getElementById("providerProfileName");
      if (nameEl) {
        const badge = data.status === "approved" ? "✓ Verified" : `⏳ ${data.status || "Pending"}`;
        nameEl.innerHTML = `${data.name || user.displayName || "Provider"} <span style="color:#c62828;font-size:13px;">${badge}</span>`;
      }

      const idEl = document.getElementById("providerProfileId");
      if (idEl) {
        idEl.textContent = `Provider ID: ${user.uid.slice(0, 8).toUpperCase()} · Status: ${data.status || "pending"}`;
      }

      // Online / Offline Control Center
      const statusText = document.getElementById("providerStatusText");
      const toggleBtn = document.getElementById("toggleOnlineBtn");
      const isOnline = data.isOnline === true;
      if (statusText) {
        statusText.textContent = isOnline ? "● Online & Receiving Requests" : "● Offline - Not Receiving Requests";
        statusText.style.color = isOnline ? "#2e7d32" : "#777";
      }
      if (toggleBtn) {
        toggleBtn.textContent = isOnline ? "Go Offline" : "Go Online";
        toggleBtn.style.background = isOnline ? "#2e7d32" : "#c62828";
      }

      // Active Services
      const svcWrap = document.getElementById("providerActiveServices");
      if (svcWrap) {
        const badges = [];
        if (data.services?.audio) badges.push(`📞 Audio (₹${data.rates?.audio || 20}/5m)`);
        if (data.services?.video) badges.push(`🎥 Video (₹${data.rates?.video || 50}/5m)`);
        if (data.services?.chat) badges.push(`💬 Paid Chat`);
        svcWrap.innerHTML = badges.length
          ? badges.map((b) => `<span style="background:#e8f5e9;color:#2e7d32;padding:8px 14px;border-radius:10px;font-weight:700;font-size:13px;margin-right:6px;">${b}</span>`).join("")
          : "<span>No active services selected.</span>";
      }

      // Real Earnings, Sessions & Wallet
      const totalEarnings = Number(data.totalEarnings || 0);
      const platformFee = Number(data.platformFeeTotal || Math.round(totalEarnings * 0.2));
      const available = Number(data.availableBalance ?? (totalEarnings - platformFee));
      const withdrawn = Number(data.totalWithdrawn || 0);
      const totalSessions = Number(data.totalSessions || 0);

      const earnEl = document.getElementById("providerTotalEarnings");
      const payoutEl = document.getElementById("providerAvailablePayout");
      const sessEl = document.getElementById("providerTotalSessions");
      const avEl = document.getElementById("walletAvailable");
      const penEl = document.getElementById("walletPending");
      const wdEl = document.getElementById("walletWithdrawn");

      if (earnEl) earnEl.textContent = `₹${totalEarnings}`;
      if (payoutEl) payoutEl.textContent = `₹${available}`;
      if (sessEl) sessEl.textContent = `${totalSessions} Sessions`;
      if (avEl) avEl.textContent = `₹${available}`;
      if (penEl) penEl.textContent = `₹${platformFee}`;
      if (wdEl) wdEl.textContent = `₹${withdrawn}`;
    }, (err) => {
      console.error("Provider realtime listener error:", err);
    });
  }

  // Bind UI Events
  function bindEvents() {
    document.getElementById("openProviderFormBtn")?.addEventListener("click", () => showSection("form"));
    document.getElementById("backToProviderBanner")?.addEventListener("click", () => showSection("hero"));
    document.getElementById("editProviderServicesBtn")?.addEventListener("click", () => showSection("form"));

    // 1. Submit Provider Application + Verification Photo + KYC Document
    document.getElementById("submitProviderApp")?.addEventListener("click", async () => {
      const user = getCurrentUser();
      const db = getDb();
      if (!user || !db) return;

      const agree = document.getElementById("agreeCompliance")?.checked;
      if (!agree) return notify("Please check the 18+ and Terms box.");

      const submitBtn = document.getElementById("submitProviderApp");
      const oldText = submitBtn ? submitBtn.textContent : "";
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Saving...";
      }

      try {
        // Optional Verification Photo Upload
        const photoInput = document.getElementById("providerPhotoInput") ||
          document.querySelector('input[type="file"][accept*="image"]');
        let verificationPhotoUrl = window.currentUserProfile?.photoURL || user.photoURL || "";
        if (photoInput && photoInput.files && photoInput.files[0]) {
          verificationPhotoUrl = await uploadFileToCloudinary(photoInput.files[0]);
        }

        // Optional KYC / Govt ID PDF Upload
        const kycInput = document.getElementById("providerKycInput") ||
          document.querySelector('input[type="file"][accept*="pdf"]');
        let kycDocUrl = "";
        let kycDocName = "";
        if (kycInput && kycInput.files && kycInput.files[0]) {
          const kycFile = kycInput.files[0];
          kycDocName = kycFile.name || "kyc_document";
          kycDocUrl = await uploadFileToCloudinary(kycFile);
        }

        const payload = {
          uid: user.uid,
          email: user.email || "",
          name: document.getElementById("providerCardName")?.textContent?.trim() || user.displayName || "Provider",
          agreeCompliance: true,
          verificationPhotoUrl,
          services: {
            audio: !!document.getElementById("serviceAudio")?.checked,
            video: !!document.getElementById("serviceVideo")?.checked,
            chat: !!document.getElementById("serviceChat")?.checked,
          },
          rates: {
            audio: Number(document.getElementById("audioRate")?.value || 20),
            video: Number(document.getElementById("videoRate")?.value || 50),
          },
          status: "pending",
          updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
        };

        if (kycDocUrl) {
          payload.kycDocUrl = kycDocUrl;
          payload.kycDocName = kycDocName;
        }

        await db.collection("providers").doc(user.uid).set(payload, { merge: true });
        notify("✅ Application & KYC details saved! Active after Admin review.");
        showSection("dash");
      } catch (err) {
        console.error(err);
        notify("Error: " + (err.message || "Could not save application."));
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = oldText;
        }
      }
    });

    // 2. Online / Offline Toggle
    document.getElementById("toggleOnlineBtn")?.addEventListener("click", async () => {
      const user = getCurrentUser();
      const db = getDb();
      if (!user || !db) return;

      const ref = db.collection("providers").doc(user.uid);
      const snap = await ref.get();
      if (!snap.exists) return;

      const nextState = !(snap.data().isOnline === true);
      await ref.update({
        isOnline: nextState,
        updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
      });
      notify(nextState ? "🟢 You are now Online!" : "⚪ You are now Offline.");
    });

    // 3. Withdraw Request
    document.getElementById("providerWithdrawBtn")?.addEventListener("click", async () => {
      const user = getCurrentUser();
      const db = getDb();
      if (!user || !db) return;

      const snap = await db.collection("providers").doc(user.uid).get();
      const balance = Number(snap.data()?.availableBalance || 0);
      if (balance < 100) {
        return notify(`Minimum ₹100 required. Your current balance is ₹${balance}.`);
      }

      const upi = prompt("Enter your UPI ID (e.g., name@paytm):");
      if (!upi || !upi.includes("@")) return notify("Please enter a valid UPI ID.");

      await db.collection("withdrawalRequests").add({
        uid: user.uid,
        amount: balance,
        upiId: upi.trim(),
        status: "pending",
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      });
      notify("✅ Withdrawal request sent to Admin!");
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    bindEvents();
    if (typeof firebase !== "undefined" && firebase.auth) {
      firebase.auth().onAuthStateChanged(() => listenProviderState());
    }
  });
})();



