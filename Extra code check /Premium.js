(function () {
  "use strict";

  const PLAN_KEY = "rc_demo_plan";
  const BOOST_END_KEY = "rc_demo_boost_end_at";
  const VIP_THEME_KEY = "rc_demo_vip_theme_on";
  const VERIFIED_ONLY_KEY = "rc_demo_disc_verified";
  const ONLINE_ONLY_KEY = "rc_demo_disc_online";
  const CUSTOM_TAG_KEY = "rc_demo_custom_tag";
  const CUSTOM_ACCENT_KEY = "rc_demo_custom_accent";
  const PRIORITY_TICKETS_KEY = "rc_demo_vip_priority_tickets";

  const BOOSTED_TARGET_NAME = "";

  const PLAN_CONFIG = {
    Free: {
      canBoost: false,
      canVipTheme: false,
      canPrioritySupport: false,
      canUndo: false,
      canExtraDiscovery: false,
      canCustomize: false,
      label: "Free active: Basic demo plan. Preview Gold or VIP to test perks."
    },
    Gold: {
      canBoost: true,
      canVipTheme: false,
      canPrioritySupport: false,
      canUndo: true,
      canExtraDiscovery: true,
      canCustomize: true,
      label: "Gold preview active: All 4 Gold perks unlocked! VIP Theme & Priority Support require VIP."
    },
    VIP: {
      canBoost: true,
      canVipTheme: true,
      canPrioritySupport: true,
      canUndo: true,
      canExtraDiscovery: true,
      canCustomize: true,
      label: "VIP preview active: All Gold perks + VIP Profile Theme + Priority Support unlocked!"
    }
  };

  const CUSTOM_ACCENTS = {
    none: {
      label: "Default",
      border: "",
      bg: "",
      glow: "",
      sparkleColor: "#eab308",
      badgeBg: "linear-gradient(135deg, #ff2e5b 0%, #ff7a18 100%)",
      badgeBorder: "#ffd6df"
    },
    rose: {
      label: "Rose Glow",
      border: "#ff2452",
      bg: "linear-gradient(180deg, #ffe4ea 0%, #fff7f9 55%, #ffffff 100%)",
      glow: "0 14px 32px rgba(255, 36, 82, 0.28)",
      sparkleColor: "#ff2452",
      badgeBg: "linear-gradient(135deg, #ff1e56 0%, #ff6b8b 100%)",
      badgeBorder: "#ffe0e7"
    },
    gold: {
      label: "Sunset Gold",
      border: "#f59e0b",
      bg: "linear-gradient(180deg, #fef3c7 0%, #fffbeb 55%, #ffffff 100%)",
      glow: "0 14px 32px rgba(245, 158, 11, 0.3)",
      sparkleColor: "#eab308",
      badgeBg: "linear-gradient(135deg, #f59e0b 0%, #fbbf24 100%)",
      badgeBorder: "#fef08a"
    },
    violet: {
      label: "Royal Spark",
      border: "#7c3aed",
      bg: "linear-gradient(180deg, #ede9fe 0%, #f5f3ff 55%, #ffffff 100%)",
      glow: "0 14px 32px rgba(124, 58, 237, 0.28)",
      sparkleColor: "#7c3aed",
      badgeBg: "linear-gradient(135deg, #7c3aed 0%, #a855f7 100%)",
      badgeBorder: "#e9d5ff"
    }
  };

  let boostInterval = null;
  let lastBoostActiveState = null;
  let swipeHistory = [];

  function getSavedPlan() {
  const raw = String(
    window.currentUserProfile?.plan ||
    window.profileSchema?.plan ||
    document.body.getAttribute("data-rc-plan") ||
    "Free"
  ).trim().toLowerCase();

  if (raw === "vip") return "VIP";
  if (raw === "gold") return "Gold";
  return "Free";
}

function isVipThemeEnabled() {
  if (typeof window.profileSchema?.vipThemeOn === "boolean") {
    return window.profileSchema.vipThemeOn;
  }
  return document.body.getAttribute("data-rc-vip-theme") === "on";
}


  function getBoostRemainingMs() {
    const plan = getSavedPlan();
    if (!PLAN_CONFIG[plan]?.canBoost) return 0;
    const endAt = Number(window.profileSchema?.boostUntil || 0);

    return Math.max(0, endAt - Date.now());
  }

  function isBoostActive() {
    return getBoostRemainingMs() > 0;
  }

  function formatRemaining(ms) {
    const totalSec = Math.floor(ms / 1000);
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  function notify(msg) {
    if (typeof window.toast === "function") {
      window.toast(msg);
    } else {
      console.log("[RED CHILLI Premium]", msg);
    }
  }

  function getSavedPriorityTickets() {
    try {
      const raw = localStorage.getItem(PRIORITY_TICKETS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function savePriorityTicket(ticket) {
    const list = getSavedPriorityTickets();
    list.unshift(ticket);
    localStorage.setItem(PRIORITY_TICKETS_KEY, JSON.stringify(list.slice(0, 25)));
  }

  /* =========================================================
     1. STYLES: BLINKING STARS, SPOTLIGHT BADGE & VIP THEME
     ========================================================= */
  function injectPremiumStyles() {
    if (document.getElementById("rc-premium-master-style")) return;
    const styleTag = document.createElement("style");
    styleTag.id = "rc-premium-master-style";
    styleTag.textContent = `
      @keyframes rcBadgeShine {
        0% { box-shadow: 0 0 8px rgba(255, 193, 7, 0.45); transform: translateY(0); }
        50% { box-shadow: 0 0 20px rgba(255, 65, 108, 0.75); transform: translateY(-1px); }
        100% { box-shadow: 0 0 8px rgba(255, 193, 7, 0.45); transform: translateY(0); }
      }
      @keyframes rcStarTwinkle {
        0%, 100% { opacity: 0.22; transform: scale(0.75) rotate(0deg); }
        50% { opacity: 1; transform: scale(1.28) rotate(25deg); }
      }
      body[data-rc-vip-theme="on"] .sidebar {
        border-right: 2px solid #ffcb55 !important;
        box-shadow: inset -4px 0 18px rgba(255, 203, 85, 0.14);
      }
      body[data-rc-vip-theme="on"] #view-profile .panel,
      body[data-rc-vip-theme="on"] #view-premium .panel.rc-perks-studio {
        border-color: #eab308 !important;
        box-shadow: 0 10px 28px rgba(234, 179, 8, 0.2) !important;
        background: linear-gradient(180deg, #fffdf5 0%, #ffffff 45%) !important;
      }
      .rc-vip-pill {
        position: relative;
        overflow: visible;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 6px 14px;
        border-radius: 999px;
        font-size: 13px;
        font-weight: 800;
        letter-spacing: 0.3px;
        background: linear-gradient(135deg, #fde047, #f59e0b);
        color: #2b1800;
        border: 1.5px solid #fff3b0;
        margin-left: 10px;
        vertical-align: middle;
        animation: rcBadgeShine 2.4s infinite ease-in-out;
      }
      .rc-custom-shine-badge {
        position: relative;
        overflow: visible;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 6px 15px;
        border-radius: 999px;
        font-size: 13px;
        font-weight: 800;
        letter-spacing: 0.25px;
        background: linear-gradient(135deg, #ff2e5b 0%, #ff7a18 100%);
        color: #ffffff;
        border: 1.5px solid #ffd6df;
        margin-left: 10px;
        vertical-align: middle;
        text-shadow: 0 1px 2px rgba(0, 0, 0, 0.25);
        animation: rcBadgeShine 2.2s infinite ease-in-out;
      }
      .rc-vip-pill::after,
      .rc-custom-shine-badge::after {
        content: "";
        position: absolute;
        top: 0;
        left: -75%;
        width: 50%;
        height: 100%;
        background: linear-gradient(
          120deg,
          rgba(255, 255, 255, 0) 0%,
          rgba(255, 255, 255, 0.75) 50%,
          rgba(255, 255, 255, 0) 100%
        );
        transform: skewX(-22deg);
        animation: rcGlossSweep 2.6s infinite ease-in-out;
        pointer-events: none;
      }
      @keyframes rcGlossSweep {
        0% { left: -75%; }
        60%, 100% { left: 135%; }
      }
      .rc-badge-blink-star {
        position: absolute;
        top: -8px;
        right: -5px;
        font-size: 13px;
        line-height: 1;
        color: #fff799;
        text-shadow: 0 0 8px #ffffff;
        pointer-events: none;
        animation: rcStarTwinkle 1.35s infinite ease-in-out;
      }
      .rc-sparkle-layer {
        pointer-events: none;
        position: absolute;
        inset: 0;
        overflow: hidden;
        border-radius: inherit;
        z-index: 4;
      }
      .rc-sparkle-star {
        position: absolute;
        font-size: 15px;
        line-height: 1;
        animation: rcStarTwinkle 1.7s infinite ease-in-out;
      }
      .rc-top-boost-banner {
        display: none;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 10px 14px;
        margin-bottom: 16px;
        border-radius: 14px;
        background: linear-gradient(135deg, #fff0f3, #fff8e7);
        border: 1px solid #ffc7d2;
        font-size: 13px;
        font-weight: 700;
        color: #8f0b29;
      }
      .rc-top-boost-banner.is-active {
        display: flex;
      }
      .rc-top-boost-timer {
        background: #d50d37;
        color: #fff;
        padding: 4px 10px;
        border-radius: 999px;
        font-size: 12px;
        font-weight: 800;
        white-space: nowrap;
      }
      .rc-priority-report-box {
        margin-top: 12px;
        padding: 14px;
        border-radius: 12px;
        border: 1px solid #f2d5dc;
        background: #fff9fa;
      }
      .rc-priority-field {
        margin-bottom: 10px;
      }
      .rc-priority-field label {
        display: block;
        font-size: 12px;
        font-weight: 700;
        margin-bottom: 4px;
      }
      .rc-priority-field select,
      .rc-priority-field input,
      .rc-priority-field textarea {
        width: 100%;
        box-sizing: border-box;
        padding: 9px 11px;
        border-radius: 10px;
        border: 1px solid #d9d9e3;
        background: #ffffff;
        font-family: inherit;
        font-size: 13px;
      }
      .rc-priority-field textarea {
        min-height: 76px;
        resize: vertical;
      }
    `;
    document.head.appendChild(styleTag);
  }

  function applyVipThemeVisuals(plan) {
    injectPremiumStyles();
    const active = plan === "VIP" && isVipThemeEnabled();
    document.body.setAttribute("data-rc-vip-theme", active ? "on" : "off");

    const profileHeading = document.querySelector("#view-profile .welcome h1");
    let vipBadge = document.getElementById("rcVipProfileBadge");
    if (active && profileHeading) {
      if (!vipBadge) {
        vipBadge = document.createElement("span");
        vipBadge.id = "rcVipProfileBadge";
        vipBadge.className = "rc-vip-pill";
        vipBadge.innerHTML = `👑 VIP THEME <span class="rc-badge-blink-star">✦</span>`;
        profileHeading.appendChild(vipBadge);
      }
    } else if (vipBadge) {
      vipBadge.remove();
    }
  }

  /* =========================================================
     2. TOP BOOST BANNER + AUTO-FETCH BOOST BADGE
     ========================================================= */
  function ensureTopBoostBanner(viewId, bannerId) {
    const viewEl = document.getElementById(viewId);
    if (!viewEl) return null;

    let banner = document.getElementById(bannerId);
    if (!banner) {
      banner = document.createElement("div");
      banner.id = bannerId;
      banner.className = "rc-top-boost-banner";
      banner.innerHTML = `
        <span>🔥 Profile Boost Active — Prioritized on top (Demo)</span>
        <span class="rc-top-boost-timer" data-boost-countdown>30:00</span>
      `;
      viewEl.insertBefore(banner, viewEl.firstChild);
    }
    return banner;
  }

  function getActiveBoostedUserName() {
    const manual = String(BOOSTED_TARGET_NAME || "").trim();
    if (manual) return manual;

    if (window.__rcActiveBoostedName) {
      return String(window.__rcActiveBoostedName).trim();
    }

    if (window.currentUser && window.currentUser.name) {
      return String(window.currentUser.name).trim();
    }

    const profileHeading = document.querySelector("#view-profile .welcome h1");
    if (profileHeading) {
      const clone = profileHeading.cloneNode(true);
      clone
        .querySelectorAll(".rc-vip-pill, .rc-custom-shine-badge, .rc-badge-blink-star")
        .forEach((el) => el.remove());
      const txt = (clone.textContent || "").trim();
      if (txt) return txt.split(",")[0].trim();
    }

    const savedProfileRaw =
      localStorage.getItem("rc_demo_profile") || localStorage.getItem("rc_user_profile");
    if (savedProfileRaw) {
      try {
        const parsed = JSON.parse(savedProfileRaw);
        if (parsed && parsed.name) return String(parsed.name).trim();
      } catch (_) {}
    }

    if (Array.isArray(window.profiles) && window.profiles.length > 0) {
      const topOrVerified =
        window.profiles.find((p) => p && p.verified) || window.profiles[0];
      if (topOrVerified && topOrVerified.name) {
        return String(topOrVerified.name).trim();
      }
    }

    return "";
  }

  function findCardByName(cards, targetName) {
    const clean = String(targetName || "").trim().toLowerCase();
    if (!clean) return null;
    return (
      cards.find((card) => {
        const text = (card.innerText || card.textContent || "").toLowerCase();
        return text.includes(clean);
      }) || null
    );
  }

  function isCurrentDiscoverCardBoosted() {
    const cardContainer = document.getElementById("discoverCard");
    if (!cardContainer) return false;

    const headingText = (cardContainer.querySelector(".hero-info h2")?.textContent || "").toLowerCase();
    const cleanName = getActiveBoostedUserName().toLowerCase();

    if (cleanName) {
      return headingText.includes(cleanName);
    }

    return Boolean(cardContainer.querySelector(".verified"));
  }

  function syncDiscoverBoostBadge(active) {
    const discoverView = document.getElementById("view-discover");
    if (discoverView) {
      discoverView.querySelectorAll(".rc-discover-boost-tag").forEach((el) => el.remove());
    }

    const cardContainer = document.getElementById("discoverCard");
    if (!cardContainer) return;

    if (Boolean(active) && isCurrentDiscoverCardBoosted()) {
      if (getComputedStyle(cardContainer).position === "static") {
        cardContainer.style.position = "relative";
      }
      const badge = document.createElement("span");
      badge.className = "rc-discover-boost-tag";
      badge.textContent = "🔥 Boosted";
      badge.style.cssText =
        "position:absolute;top:12px;left:12px;z-index:8;padding:4px 10px;border-radius:999px;font-size:11px;font-weight:800;background:linear-gradient(135deg,#ff2452,#ff8a00);color:#fff;box-shadow:0 4px 12px rgba(255,36,82,0.35);pointer-events:none;";
      cardContainer.appendChild(badge);
    }
  }

  function prioritizeBoostedCardOnly() {
    const active = isBoostActive();
    const dashGrid = document.getElementById("dashboardPeople");
    const activeBoostName = getActiveBoostedUserName();

    if (dashGrid && dashGrid.children.length > 0) {
      const cards = Array.from(dashGrid.children);

      if (active && cards.length > 1) {
        const boostedCard =
          findCardByName(cards, activeBoostName) ||
          cards.find((c) => c.querySelector(".verified")) ||
          cards[0];

        if (boostedCard && dashGrid.firstElementChild !== boostedCard) {
          dashGrid.insertBefore(boostedCard, dashGrid.firstElementChild);
        }
      }

      const updatedCards = Array.from(dashGrid.children);
      updatedCards.forEach((card, idx) => {
        let pill = card.querySelector(".rc-priority-boost-tag");
        if (active && idx === 0) {
          if (getComputedStyle(card).position === "static") {
            card.style.position = "relative";
          }
          if (!pill) {
            pill = document.createElement("span");
            pill.className = "rc-priority-boost-tag";
            pill.textContent = "🔥 Boosted";
            pill.style.cssText =
              "position:absolute;top:10px;left:10px;z-index:5;padding:4px 9px;border-radius:999px;font-size:11px;font-weight:800;background:linear-gradient(135deg,#ff2452,#ff8a00);color:#fff;box-shadow:0 4px 12px rgba(255,36,82,0.3);pointer-events:none;";
            card.insertBefore(pill, card.firstChild);
          }
        } else if (pill) {
          pill.remove();
        }
      });
    }

    if (active && Array.isArray(window.profiles) && window.profiles.length > 1 && !window.__rcBoostMovedToFront) {
      const cleanName = String(activeBoostName || "").trim().toLowerCase();
      const idx = cleanName
        ? window.profiles.findIndex((p) => p && String(p.name || "").toLowerCase().includes(cleanName))
        : window.profiles.findIndex((p) => p && p.verified);

      if (idx > 0) {
        const [picked] = window.profiles.splice(idx, 1);
        window.profiles.unshift(picked);
        window.__rcBoostMovedToFront = true;
        window.currentIndex = 0;
        if (typeof window.renderDiscover === "function") {
          window.renderDiscover();
        }
      }
    }

    syncDiscoverBoostBadge(active);
  }

  function renderTopBoostBanners() {
    injectPremiumStyles();
    const dashBanner = ensureTopBoostBanner("view-dashboard", "rcDashboardTopBoostBanner");
    const discBanner = ensureTopBoostBanner("view-discover", "rcDiscoverTopBoostBanner");
    const remainingMs = getBoostRemainingMs();
    const active = remainingMs > 0;
    const formatted = formatRemaining(remainingMs);

    [dashBanner, discBanner].forEach((banner) => {
      if (!banner) return;
      banner.classList.toggle("is-active", active);
      const timerSpan = banner.querySelector("[data-boost-countdown]");
      if (timerSpan) timerSpan.textContent = formatted;
    });

    prioritizeBoostedCardOnly();
    if (!active) {
      window.__rcBoostMovedToFront = false;
      window.__rcActiveBoostedName = "";
    }

    if (lastBoostActiveState === true && !active) {
      notify("30-minute Profile Boost ended.");
    }
    lastBoostActiveState = active;
  }

  /* =========================================================
     3. PROFILE CUSTOMIZATION (BLINKING STARS + COLOR COMBO)
     ========================================================= */
  function syncSparkleStars(container, enable, color) {
    if (!container) return;
    let layer = container.querySelector(".rc-sparkle-layer");
    if (!enable) {
      if (layer) layer.remove();
      return;
    }
    if (getComputedStyle(container).position === "static") {
      container.style.position = "relative";
    }
    if (!layer) {
      layer = document.createElement("div");
      layer.className = "rc-sparkle-layer";
      const positions = [
        { top: "7%", left: "6%", delay: "0s", glyph: "✦" },
        { top: "14%", right: "8%", delay: "0.4s", glyph: "✨" },
        { top: "32%", left: "4%", delay: "0.85s", glyph: "✦" },
        { top: "48%", right: "5%", delay: "0.25s", glyph: "✨" },
        { bottom: "16%", left: "9%", delay: "0.65s", glyph: "✦" },
        { bottom: "10%", right: "10%", delay: "1.05s", glyph: "✨" }
      ];
      positions.forEach((pos) => {
        const star = document.createElement("span");
        star.className = "rc-sparkle-star";
        star.textContent = pos.glyph;
        star.style.top = pos.top || "auto";
        star.style.bottom = pos.bottom || "auto";
        star.style.left = pos.left || "auto";
        star.style.right = pos.right || "auto";
        star.style.animationDelay = pos.delay;
        layer.appendChild(star);
      });
      container.appendChild(layer);
    }
    layer.querySelectorAll(".rc-sparkle-star").forEach((st) => {
      st.style.color = color || "#eab308";
    });
  }

  function applyProfileCustomizationVisuals(plan) {
    injectPremiumStyles();
    const allowed = Boolean(PLAN_CONFIG[plan]?.canCustomize);
        const savedTag = allowed ? (window.profileSchema?.customTag || localStorage.getItem(CUSTOM_TAG_KEY) || "") : "";
    const savedAccentKey = allowed ? (window.profileSchema?.customAccent || localStorage.getItem(CUSTOM_ACCENT_KEY) || "none") : "none";

    const accentObj = CUSTOM_ACCENTS[savedAccentKey] || CUSTOM_ACCENTS.none;
    const vipActive = plan === "VIP" && isVipThemeEnabled();

    const profileHeading = document.querySelector("#view-profile .welcome h1");
    let tagEl = document.getElementById("rcCustomProfileTagBadge");
    if (savedTag && profileHeading) {
      if (!tagEl) {
        tagEl = document.createElement("span");
        tagEl.id = "rcCustomProfileTagBadge";
        tagEl.className = "rc-custom-shine-badge";
        profileHeading.appendChild(tagEl);
      }
      tagEl.innerHTML = `${savedTag} <span class="rc-badge-blink-star">✦</span>`;
      tagEl.style.background = accentObj.badgeBg;
      tagEl.style.borderColor = accentObj.badgeBorder;
    } else if (tagEl) {
      tagEl.remove();
    }

    const profilePanel = document.querySelector("#view-profile .panel");
    const customizeBox = document.getElementById("rcProfileCustomizeBox");
    const hasCustomColor = Boolean(accentObj.border);
    const showStars = allowed && (hasCustomColor || Boolean(savedTag) || vipActive);
    const activeStarColor = hasCustomColor ? accentObj.sparkleColor : "#eab308";

    if (profilePanel) {
      if (hasCustomColor) {
        profilePanel.style.setProperty("border", `2.5px solid ${accentObj.border}`, "important");
        profilePanel.style.setProperty("background", accentObj.bg, "important");
        profilePanel.style.setProperty("box-shadow", accentObj.glow, "important");
      } else if (vipActive) {
        profilePanel.style.setProperty("border", "2px solid #eab308", "important");
        profilePanel.style.setProperty("background", "linear-gradient(180deg, #fffdf5 0%, #ffffff 50%)", "important");
        profilePanel.style.setProperty("box-shadow", "0 12px 28px rgba(234, 179, 8, 0.22)", "important");
      } else {
        profilePanel.style.removeProperty("border");
        profilePanel.style.removeProperty("background");
        profilePanel.style.removeProperty("box-shadow");
      }
      syncSparkleStars(profilePanel, showStars, activeStarColor);
    }
    if (customizeBox) {
      customizeBox.style.borderColor = accentObj.border || (vipActive ? "#eab308" : "#ececf1");
    }
  }

  function ensureProfileCustomizationUI() {
    const profileView = document.getElementById("view-profile");
    if (!profileView || document.getElementById("rcProfileCustomizeBox")) return;

    const panel = profileView.querySelector(".panel");
    if (!panel) return;

    const box = document.createElement("div");
    box.id = "rcProfileCustomizeBox";
    box.style.cssText =
      "position:relative;z-index:5;margin-bottom:18px;padding:14px 16px;border-radius:14px;border:1.5px solid #ececf1;background:rgba(255,255,255,0.92);";
    box.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;">
        <strong style="font-size:13px;">✨ Profile Customization (Gold / VIP)</strong>
        <span class="badge pending" id="rcCustomizeLockBadge">🔒 Gold/VIP</span>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px;">
        <div>
          <label for="rcCustomTagSelect" style="display:block;font-size:11px;font-weight:700;margin-bottom:5px;">
            Spotlight Vibe Tag
          </label>
          <select id="rcCustomTagSelect" style="width:100%;padding:9px;border-radius:10px;border:1px solid #ddd;background:#fff;">
            <option value="">No Tag</option>
            <option value="🔥 Hot Pick">🔥 Hot Pick</option>
            <option value="☕ Coffee & Chats">☕ Coffee & Chats</option>
            <option value="✈️ Weekend Explorer">✈️ Weekend Explorer</option>
            <option value="🎶 Music Lover">🎶 Music Lover</option>
          </select>
        </div>
        <div>
          <label for="rcCustomAccentSelect" style="display:block;font-size:11px;font-weight:700;margin-bottom:5px;">
            Card Accent Frame, Color & Stars
          </label>
          <select id="rcCustomAccentSelect" style="width:100%;padding:9px;border-radius:10px;border:1px solid #ddd;background:#fff;">
            <option value="none">Default (VIP Gold Combo)</option>
            <option value="rose">Rose Glow (Pink-Red + Stars)</option>
            <option value="gold">Sunset Gold (Gold + Stars)</option>
            <option value="violet">Royal Spark (Violet + Stars)</option>
          </select>
        </div>
      </div>
    `;

    panel.insertBefore(box, panel.firstChild);

    document.getElementById("rcCustomTagSelect")?.addEventListener("change", (e) => {
      const plan = getSavedPlan();
      if (!PLAN_CONFIG[plan]?.canCustomize) {
        e.target.value = "";
        notify("Profile customization is unlocked in Gold & VIP preview.");
        return;
      }
            window.profileSchema = window.profileSchema || {};
      window.profileSchema.customTag = e.target.value;
      localStorage.setItem(CUSTOM_TAG_KEY, e.target.value);
      applyProfileCustomizationVisuals(plan);
      notify(e.target.value ? `Spotlight tag set: ${e.target.value}` : "Spotlight tag cleared");
    });

    document.getElementById("rcCustomAccentSelect")?.addEventListener("change", (e) => {
      const plan = getSavedPlan();
      if (!PLAN_CONFIG[plan]?.canCustomize) {
        e.target.value = "none";
        notify("Profile customization is unlocked in Gold & VIP preview.");
        return;
      }
            window.profileSchema = window.profileSchema || {};
      window.profileSchema.customAccent = e.target.value;
      localStorage.setItem(CUSTOM_ACCENT_KEY, e.target.value);
      applyProfileCustomizationVisuals(plan);
      notify(`Profile color & stars: ${CUSTOM_ACCENTS[e.target.value]?.label || "Default"}`);
    });
  }

  function renderProfileCustomizationUI(plan) {
    ensureProfileCustomizationUI();
    const allowed = Boolean(PLAN_CONFIG[plan]?.canCustomize);
    const badge = document.getElementById("rcCustomizeLockBadge");
    const tagSel = document.getElementById("rcCustomTagSelect");
    const accSel = document.getElementById("rcCustomAccentSelect");

    if (badge) {
      badge.textContent = allowed ? "Unlocked" : "🔒 Gold/VIP";
      badge.className = allowed ? "badge" : "badge pending";
    }
    if (tagSel) {
      tagSel.disabled = !allowed;
      tagSel.value = allowed ? (localStorage.getItem(CUSTOM_TAG_KEY) || "") : "";
    }
    if (accSel) {
      accSel.disabled = !allowed;
      accSel.value = allowed ? (localStorage.getItem(CUSTOM_ACCENT_KEY) || "none") : "none";
    }

    applyProfileCustomizationVisuals(plan);
  }

  /* =========================================================
     4. DISCOVERY CONTROLS + REPEATED UNDO & SWIPE SUPPORT
     ========================================================= */
  function isOnlineProfile(profile) {
    if (!profile) return false;
    if (typeof profile.online === "boolean") return profile.online;
    return Boolean(profile.verified);
  }

  function getFilteredDiscoverProfiles() {
    if (!Array.isArray(window.profiles) || !window.profiles.length) return [];
    const plan = getSavedPlan();
    const cfg = PLAN_CONFIG[plan] || PLAN_CONFIG.Free;
    const verifiedOnly = cfg.canExtraDiscovery && localStorage.getItem(VERIFIED_ONLY_KEY) === "true";
    const onlineOnly = cfg.canExtraDiscovery && localStorage.getItem(ONLINE_ONLY_KEY) === "true";

    const list = window.profiles.filter((p) => {
      if (verifiedOnly && !p.verified) return false;
      if (onlineOnly && !isOnlineProfile(p)) return false;
      return true;
    });

    return list.length ? list : [...window.profiles];
  }

  function renderProfileCardHtml(profileObj) {
    return `
      <div class="hero-art" style="background:${profileObj.color || "linear-gradient(135deg,#ff3157,#ff8a00)"}">
        <div class="silhouette"></div>
        ${profileObj.verified ? '<span class="verified">✓</span>' : ""}
        <div class="hero-info">
          <h2>${profileObj.name}, ${profileObj.age || ""} ${profileObj.verified ? "✓" : ""}</h2>
          <p>📍 ${profileObj.city || ""} · ${(profileObj.tags && profileObj.tags[0]) || "Explore"}</p>
        </div>
      </div>
      <div class="hero-bio">
        <p>${profileObj.bio || ""}</p>
        <div class="tags">${(profileObj.tags || []).map((t) => `<span class="tag">${t}</span>`).join("")}</div>
      </div>
      <div class="swipe-actions">
        <button type="button" class="pass" aria-label="Pass">×</button>
        <button type="button" class="star" aria-label="Super like">★</button>
        <button type="button" class="like" aria-label="Like">♥</button>
      </div>
    `;
  }

  function stepDiscoverToNextProfile() {
    const cardContainer = document.getElementById("discoverCard");
    if (!cardContainer) return;

    const list = getFilteredDiscoverProfiles();
    if (Array.isArray(window.profiles) && window.profiles.length > 0) {
      const curName = (cardContainer.querySelector(".hero-info h2")?.textContent || "")
        .split(",")[0]
        .trim()
        .toLowerCase();
      let curPos = list.findIndex((p) => p && String(p.name || "").toLowerCase() === curName);
      if (curPos < 0) curPos = 0;
      const nextObj = list[(curPos + 1) % list.length];
      const realIdx = window.profiles.indexOf(nextObj);
      window.currentIndex =
        realIdx >= 0 ? realIdx : (Number(window.currentIndex || 0) + 1) % window.profiles.length;

      if (typeof window.renderDiscover === "function") {
        window.renderDiscover();
      }
      const afterName = (cardContainer.querySelector(".hero-info h2")?.textContent || "")
        .split(",")[0]
        .trim()
        .toLowerCase();
      if (nextObj && afterName !== String(nextObj.name || "").toLowerCase()) {
        cardContainer.innerHTML = renderProfileCardHtml(nextObj);
      }
    } else if (typeof window.renderDiscover === "function") {
      window.renderDiscover();
    }

    syncDiscoverBoostBadge(isBoostActive());
  }

  function bindDiscoverCardActions() {
    const cardContainer = document.getElementById("discoverCard");
    if (!cardContainer || cardContainer.dataset.rcActionHook === "1") return;
    cardContainer.dataset.rcActionHook = "1";

    cardContainer.addEventListener("click", function (e) {
      const btn = e.target.closest(".swipe-actions button");
      if (!btn) return;

      const headingText = cardContainer.querySelector(".hero-info h2")?.textContent || "";
      const profileName = headingText.split(",")[0]?.trim() || "Profile";
      const prevHtml = cardContainer.innerHTML;
      const idx = Array.isArray(window.profiles)
        ? Math.max(
            0,
            window.profiles.findIndex(
              (p) => p && String(p.name || "").toLowerCase() === profileName.toLowerCase()
            )
          )
        : 0;

      let action = "pass";
      if (btn.classList.contains("like")) action = "like";
      else if (btn.classList.contains("star")) action = "super";

      swipeHistory.push({ index: idx, action, name: profileName, html: prevHtml });

      setTimeout(() => {
        stepDiscoverToNextProfile();
        renderDiscoveryControlsUI(getSavedPlan());
      }, 30);
    });
  }

  function applyDiscoverFilterToActiveProfile() {
    if (!Array.isArray(window.profiles) || !window.profiles.length) return;
    const allowedList = getFilteredDiscoverProfiles();
    const currentObj =
      window.profiles[Math.abs(Number(window.currentIndex || 0)) % window.profiles.length];
    if (currentObj && !allowedList.includes(currentObj)) {
      const nextRealIdx = window.profiles.indexOf(allowedList[0]);
      if (nextRealIdx >= 0) {
        window.currentIndex = nextRealIdx;
        const cardContainer = document.getElementById("discoverCard");
        if (typeof window.renderDiscover === "function") window.renderDiscover();
        if (cardContainer && allowedList[0]) {
          cardContainer.innerHTML = renderProfileCardHtml(allowedList[0]);
        }
        syncDiscoverBoostBadge(isBoostActive());
      }
    }
  }

  function ensureDiscoveryControls() {
    bindDiscoverCardActions();
    const filtersEl = document.querySelector("#view-discover .filters");
    if (!filtersEl || document.getElementById("rcExtraDiscoveryBox")) return;

    const box = document.createElement("div");
    box.id = "rcExtraDiscoveryBox";
    box.style.marginTop = "14px";
    box.style.paddingTop = "12px";
    box.style.borderTop = "1px dashed var(--line, #ececf1)";
    box.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
        <strong style="font-size:12px;">Gold / VIP Discovery Controls</strong>
        <span class="badge pending" id="rcDiscLockBadge">🔒 Gold/VIP</span>
      </div>

      <button type="button" class="btn-outline" id="rcUndoSwipeBtn" style="width:100%;">
        ↩️ Undo Last Swipe (0)
      </button>
    `;

    filtersEl.insertAdjacentElement("afterend", box);

    document.getElementById("rcVerifiedOnlyToggle")?.addEventListener("change", (e) => {
      const plan = getSavedPlan();
      if (!PLAN_CONFIG[plan]?.canExtraDiscovery) {
        e.target.checked = false;
        notify("Verified filter requires Gold or VIP preview.");
        return;
      }
      localStorage.setItem(VERIFIED_ONLY_KEY, String(e.target.checked));
      applyDiscoverFilterToActiveProfile();
      notify(e.target.checked ? "Showing verified profiles (demo)" : "Verified filter off");
    });

    document.getElementById("rcOnlineOnlyToggle")?.addEventListener("change", (e) => {
      const plan = getSavedPlan();
      if (!PLAN_CONFIG[plan]?.canExtraDiscovery) {
        e.target.checked = false;
        notify("Online filter requires Gold or VIP preview.");
        return;
      }
      localStorage.setItem(ONLINE_ONLY_KEY, String(e.target.checked));
      applyDiscoverFilterToActiveProfile();
      notify(e.target.checked ? "Showing online profiles (demo)" : "Online filter off");
    });

    document.getElementById("rcUndoSwipeBtn")?.addEventListener("click", () => {
      const plan = getSavedPlan();
      if (!PLAN_CONFIG[plan]?.canUndo) {
        notify("Undo swipe is unlocked in Gold & VIP demo preview.");
        return;
      }
      const last = swipeHistory.pop();
      if (!last) {
        notify("No recent swipe to undo in this session.");
        return;
      }

      const cardContainer = document.getElementById("discoverCard");
      let restoredObj = null;

      if (Array.isArray(window.profiles) && window.profiles.length > 0) {
        const foundIdx = window.profiles.findIndex(
          (p) => p && String(p.name || "").toLowerCase() === String(last.name || "").toLowerCase()
        );
        const targetIdx = foundIdx >= 0 ? foundIdx : Math.max(0, last.index);
        window.currentIndex = targetIdx;
        restoredObj = window.profiles[targetIdx];
      }

      if (typeof window.renderDiscover === "function") {
        window.renderDiscover();
      }

      if (cardContainer) {
        if (restoredObj) {
          cardContainer.innerHTML = renderProfileCardHtml(restoredObj);
        } else if (last.html) {
          cardContainer.innerHTML = last.html;
        }
      }

      syncDiscoverBoostBadge(isBoostActive());
      renderDiscoveryControlsUI(plan);
      notify(`↩️ Restored ${last.name} (demo)`);
    });
  }

  function renderDiscoveryControlsUI(plan) {
    ensureDiscoveryControls();
    const cfg = PLAN_CONFIG[plan] || PLAN_CONFIG.Free;
    const badge = document.getElementById("rcDiscLockBadge");
    const verToggle = document.getElementById("rcVerifiedOnlyToggle");
    const onToggle = document.getElementById("rcOnlineOnlyToggle");
    const undoBtn = document.getElementById("rcUndoSwipeBtn");

    if (badge) {
      badge.textContent = cfg.canExtraDiscovery ? "Unlocked" : "🔒 Gold/VIP";
      badge.className = cfg.canExtraDiscovery ? "badge" : "badge pending";
    }

    if (verToggle) {
      verToggle.disabled = !cfg.canExtraDiscovery;
      verToggle.checked = cfg.canExtraDiscovery && localStorage.getItem(VERIFIED_ONLY_KEY) === "true";
    }

    if (onToggle) {
      onToggle.disabled = !cfg.canExtraDiscovery;
      onToggle.checked = cfg.canExtraDiscovery && localStorage.getItem(ONLINE_ONLY_KEY) === "true";
    }

    if (undoBtn) {
      undoBtn.textContent = cfg.canUndo
        ? `↩️ Undo Last Swipe (${swipeHistory.length})`
        : `🔒 Undo Swipe (Gold/VIP)`;
    }
  }

  /* =========================================================
     5. PERKS STUDIO (#view-premium) + VIP PRIORITY REPORT FORM
     ========================================================= */
  function bindPriorityReportFormEvents() {
    const formEl = document.getElementById("rcPriorityReportForm");
    const closeBtn = document.getElementById("rcClosePriorityReportBtn");
    if (!formEl || formEl.dataset.rcBound === "1") return;
    formEl.dataset.rcBound = "1";

    closeBtn?.addEventListener("click", () => {
      formEl.style.display = "none";
    });

    formEl.addEventListener("submit", async function (e) {
      e.preventDefault();
      const plan = getSavedPlan();
      if (!PLAN_CONFIG[plan]?.canPrioritySupport) {
        formEl.style.display = "none";
        notify("Priority Support requires VIP preview.");
        return;
      }

      const subject = (document.getElementById("rcPrioritySubject")?.value || "").trim();
      const details = (document.getElementById("rcPriorityDetails")?.value || "").trim();

      if (!subject || !details) {
        notify("Please enter both Subject and Details for Priority Support.");
        return;
      }

      const ticketPayload = {
        id: "VIP-" + Date.now().toString().slice(-6),
        plan: "VIP",
        priority: "high",
        subject,
        details,
        createdAt: new Date().toISOString()
      };

      // Future Firebase hook: define window.__rcSubmitPriorityTicket(ticketPayload) when backend is connected
      if (typeof window.__rcSubmitPriorityTicket === "function") {
        try {
          await window.__rcSubmitPriorityTicket(ticketPayload);
        } catch (err) {
          console.error("[Priority Support Backend Error]", err);
        }
      }

      savePriorityTicket(ticketPayload);
      formEl.reset();
      formEl.style.display = "none";
      renderPrioritySupportState(plan);
      notify(`⚡ VIP Priority Ticket #${ticketPayload.id} logged (demo).`);
    });
  }

  function ensurePerksStudio() {
    const premiumView = document.getElementById("view-premium");
    if (!premiumView) return null;

    let studio = document.getElementById("rcPremiumPerksStudio");
    if (!studio) {
      studio = document.createElement("div");
      studio.id = "rcPremiumPerksStudio";
      studio.className = "panel rc-perks-studio";
      studio.style.marginTop = "18px";
      studio.innerHTML = `
        <div class="panel-head">
          <h2>Active Perks Studio (Demo)</h2>
          <span class="subtle" id="rcPerksPlanTag">Plan: Free</span>
        </div>
        <p class="subtle" id="rcPerksSummary" style="margin-top:0;margin-bottom:14px;"></p>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:14px;">
          <div style="border:1px solid var(--line,#ececf1);border-radius:14px;padding:15px;background:#fff;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
              <strong>🔥 Profile Boost (30m)</strong>
              <span class="badge" id="rcBoostBadge">Ready</span>
            </div>
            <p class="subtle" style="margin:8px 0 12px;">
              Boost visibility in demo preview with a live 30-minute timer.
            </p>
            <div style="font-size:18px;font-weight:800;margin-bottom:10px;" id="rcBoostTimer">
              Timer: 30:00
            </div>
            <button type="button" class="btn-red" style="width:100%;" id="rcActivateBoostBtn">
              Activate 30m Boost
            </button>
          </div>

          <div style="border:1px solid var(--line,#ececf1);border-radius:14px;padding:15px;background:#fff;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
              <strong>👑 VIP Profile Theme</strong>
              <span class="badge pending" id="rcVipThemeBadge">VIP Only</span>
            </div>
            <p class="subtle" style="margin:8px 0 12px;">
              Applies VIP gold accent styling & badge on your profile preview.
            </p>
            <div style="font-size:13px;font-weight:700;margin-bottom:10px;" id="rcVipThemeStatus">
              Theme Status: Off
            </div>
            <button type="button" class="btn-outline" style="width:100%;" id="rcToggleVipThemeBtn">
              Toggle VIP Theme
            </button>
          </div>
        </div>

        <div style="margin-top:14px;border:1px solid var(--line,#ececf1);border-radius:14px;padding:15px;background:#fff;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <strong>⚡ Priority Support</strong>
            <span class="badge pending" id="rcPrioritySupportBadge">VIP Only</span>
          </div>
          <p class="subtle" style="margin:8px 0 12px;">
            Dedicated VIP priority report queue for urgent account, plan, or call issues.
          </p>
          <div style="font-size:13px;font-weight:700;margin-bottom:10px;" id="rcPrioritySupportStatus">
            Queue Status: Locked (Select Preview VIP)
          </div>
          <button type="button" class="btn-outline" style="width:100%;" id="rcPrioritySupportBtn">
            Open Priority Support
          </button>

          <form id="rcPriorityReportForm" class="rc-priority-report-box" style="display:none;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;">
              <strong style="font-size:13px;">⚡ VIP Priority Report</strong>
              <button type="button" id="rcClosePriorityReportBtn" style="border:none;background:transparent;font-weight:800;cursor:pointer;">✕</button>
            </div>
            <div class="rc-priority-field">
              <label for="rcPrioritySubject">Subject</label>
              <input type="text" id="rcPrioritySubject" placeholder="Write your issue subject" maxlength="100" />
            </div>
            <div class="rc-priority-field">
              <label for="rcPriorityDetails">Details</label>
              <textarea id="rcPriorityDetails" placeholder="Describe what happened for VIP priority queue..." maxlength="600"></textarea>
            </div>
            <button type="submit" class="btn-red" style="width:100%;">
              Submit Priority Request
            </button>
          </form>
        </div>
      `;

      const principlesPanel = premiumView.querySelector(".panel");
      if (principlesPanel) {
        principlesPanel.insertAdjacentElement("beforebegin", studio);
      } else {
        premiumView.appendChild(studio);
      }

      document.getElementById("rcActivateBoostBtn")?.addEventListener("click", handleBoostClick);
      document.getElementById("rcToggleVipThemeBtn")?.addEventListener("click", handleVipThemeClick);
      document.getElementById("rcPrioritySupportBtn")?.addEventListener("click", handlePrioritySupportClick);
      bindPriorityReportFormEvents();
    }

    return studio;
  }

  function renderBoostState(plan) {
    const cfg = PLAN_CONFIG[plan] || PLAN_CONFIG.Free;
    const remainingMs = getBoostRemainingMs();
    const isRunning = remainingMs > 0;

    const timerEl = document.getElementById("rcBoostTimer");
    const badgeEl = document.getElementById("rcBoostBadge");
    const btnEl = document.getElementById("rcActivateBoostBtn");

    if (timerEl) {
      timerEl.textContent = isRunning
        ? `Boost Active: ${formatRemaining(remainingMs)} left`
        : "Timer: 30:00";
    }

    if (badgeEl) {
      if (isRunning) {
        badgeEl.textContent = "🔥 Boosted";
        badgeEl.className = "badge";
      } else if (cfg.canBoost) {
        badgeEl.textContent = "Unlocked";
        badgeEl.className = "badge";
      } else {
        badgeEl.textContent = "🔒 Gold/VIP";
        badgeEl.className = "badge pending";
      }
    }

    if (btnEl) {
      if (!cfg.canBoost) {
        btnEl.textContent = "🔒 Preview Gold or VIP to Boost";
      } else if (isRunning) {
        btnEl.textContent = `Stop Boost (${formatRemaining(remainingMs)})`;
      } else {
        btnEl.textContent = "Activate 30m Boost";
      }
    }

    renderTopBoostBanners();
  }

  function renderVipThemeState(plan) {
    const cfg = PLAN_CONFIG[plan] || PLAN_CONFIG.Free;
    const enabled = isVipThemeEnabled();
    const statusEl = document.getElementById("rcVipThemeStatus");
    const badgeEl = document.getElementById("rcVipThemeBadge");
    const btnEl = document.getElementById("rcToggleVipThemeBtn");

    if (statusEl) {
      statusEl.textContent =
        plan === "VIP"
          ? `Theme Status: ${enabled ? "Active (VIP Gold)" : "Off"}`
          : "Theme Status: Locked (Select Preview VIP)";
    }

    if (badgeEl) {
      if (plan === "VIP" && enabled) {
        badgeEl.textContent = "👑 VIP Active";
        badgeEl.className = "badge";
      } else if (cfg.canVipTheme) {
        badgeEl.textContent = "Unlocked";
        badgeEl.className = "badge";
      } else {
        badgeEl.textContent = "🔒 VIP Only";
        badgeEl.className = "badge pending";
      }
    }

    if (btnEl) {
      if (!cfg.canVipTheme) {
        btnEl.textContent = "🔒 Preview VIP to Unlock Theme";
      } else {
        btnEl.textContent = enabled ? "Turn VIP Theme Off" : "Turn VIP Theme On";
      }
    }

    applyVipThemeVisuals(plan);
  }

  function renderPrioritySupportState(plan) {
    const allowed = Boolean(PLAN_CONFIG[plan]?.canPrioritySupport);
    const statusEl = document.getElementById("rcPrioritySupportStatus");
    const badgeEl = document.getElementById("rcPrioritySupportBadge");
    const btnEl = document.getElementById("rcPrioritySupportBtn");
    const formEl = document.getElementById("rcPriorityReportForm");
    const tickets = getSavedPriorityTickets();

    if (!allowed && formEl) {
      formEl.style.display = "none";
    }

    if (statusEl) {
      if (!allowed) {
        statusEl.textContent = "Queue Status: Locked (Select Preview VIP)";
      } else if (tickets.length > 0) {
        statusEl.textContent = `Queue Status: VIP Priority Ready · Last Ticket #${tickets[0].id} (Demo)`;
      } else {
        statusEl.textContent = "Queue Status: High-Priority VIP Ready (Demo)";
      }
    }

    if (badgeEl) {
      badgeEl.textContent = allowed ? "⚡ VIP Priority" : "🔒 VIP Only";
      badgeEl.className = allowed ? "badge" : "badge pending";
    }

    if (btnEl) {
      btnEl.textContent = allowed
        ? "Open Priority Support"
        : "🔒 Preview VIP for Priority Support";
    }
  }

  function handleBoostClick() {
    const plan = getSavedPlan();
    const cfg = PLAN_CONFIG[plan] || PLAN_CONFIG.Free;
    if (!cfg.canBoost) {
      notify("Profile Boost is for Gold & VIP demo preview. Click Preview Gold or VIP first.");
      return;
    }

    if (getBoostRemainingMs() > 0) {
      window.profileSchema.isBoosted = false;
window.profileSchema.boostUntil = 0;

      window.__rcBoostMovedToFront = false;
      window.__rcActiveBoostedName = "";
      lastBoostActiveState = false;
      renderBoostState(plan);
      notify("⏹️ Profile Boost stopped & badge removed.");
      return;
    }

    const endAt = Date.now() + 30 * 60 * 1000;
    window.profileSchema.isBoosted = true;
window.profileSchema.boostUntil = endAt;

    window.__rcBoostMovedToFront = false;
    window.__rcActiveBoostedName = getActiveBoostedUserName();
    renderBoostState(plan);
    notify("🔥 30-minute demo Profile Boost started!");
  }

    function handleVipThemeClick() {
    const plan = getSavedPlan();
    const cfg = PLAN_CONFIG[plan] || PLAN_CONFIG.Free;
    if (!cfg.canVipTheme) {
      notify("VIP Profile Theme requires VIP preview. Click Preview VIP first.");
      return;
    }
    const nextState = !isVipThemeEnabled();
    window.profileSchema = window.profileSchema || {};
    window.profileSchema.vipThemeOn = nextState;
    document.body.setAttribute("data-rc-vip-theme", nextState ? "on" : "off");
    renderVipThemeState(plan);
    notify(nextState ? "👑 VIP Profile Theme turned ON (demo)" : "VIP Profile Theme turned OFF");
  }


  function handlePrioritySupportClick() {
    const plan = getSavedPlan();
    if (!PLAN_CONFIG[plan]?.canPrioritySupport) {
      notify("Priority Support requires VIP preview. Click Preview VIP first.");
      return;
    }
    const formEl = document.getElementById("rcPriorityReportForm");
    if (!formEl) return;
    const willOpen = formEl.style.display === "none" || !formEl.style.display;
    formEl.style.display = willOpen ? "block" : "none";
    if (willOpen) {
      document.getElementById("rcPrioritySubject")?.focus();
    }
  }

  /* =========================================================
     6. PLAN BUTTONS & MASTER UI SYNC
     ========================================================= */
  function updateButtonsAndStudio(activePlan) {
        document.body.setAttribute("data-rc-plan", activePlan);
    window.profileSchema = window.profileSchema || {};
    window.profileSchema.plan = String(activePlan || "").toLowerCase();
    window.profileSchema.isVip = window.profileSchema.plan === "vip";

    if (!PLAN_CONFIG[activePlan]?.canBoost) {
      window.profileSchema.isBoosted = false;
      window.profileSchema.boostUntil = 0;
    }


    const freeBtn = document.querySelector('.packages .package button[data-demo]');
    const goldBtn = document.querySelector('.packages .package button[data-plan="Gold"]');
    const vipBtn = document.querySelector('.packages .package button[data-plan="VIP"]');

    if (freeBtn && goldBtn && vipBtn) {
      freeBtn.textContent = activePlan === "Free" ? "Current demo plan" : "Switch to Free";
      freeBtn.className = activePlan === "Free" ? "btn-red" : "btn-outline";
      freeBtn.style.width = "100%";

      goldBtn.textContent = activePlan === "Gold" ? "Current demo plan (Gold)" : "Preview Gold";
      goldBtn.className = activePlan === "Gold" ? "btn-red plan-demo" : "btn-outline plan-demo";
      goldBtn.style.width = "100%";

      vipBtn.textContent = activePlan === "VIP" ? "Current demo plan (VIP)" : "Preview VIP";
      vipBtn.className = activePlan === "VIP" ? "btn-red plan-demo" : "btn-outline plan-demo";
      vipBtn.style.width = "100%";
    }

    ensurePerksStudio();
    const planTag = document.getElementById("rcPerksPlanTag");
    const summaryEl = document.getElementById("rcPerksSummary");
    const cfg = PLAN_CONFIG[activePlan] || PLAN_CONFIG.Free;

    if (planTag) planTag.textContent = `Plan: ${activePlan}`;
    if (summaryEl) summaryEl.textContent = cfg.label;

    renderBoostState(activePlan);
    renderVipThemeState(activePlan);
    renderPrioritySupportState(activePlan);
    renderProfileCustomizationUI(activePlan);
    renderDiscoveryControlsUI(activePlan);
  }

  document.addEventListener("click", function (e) {
    const planBtn = e.target.closest(".packages .package button[data-plan]");
    if (planBtn) {
      const chosen = planBtn.getAttribute("data-plan");
      if (!PLAN_CONFIG[chosen]) return;
      
      updateButtonsAndStudio(chosen);
      return;
    }

    const freeBtn = e.target.closest(".packages .package button[data-demo]");
    if (freeBtn) {
      
      updateButtonsAndStudio("Free");
      return;
    }

    const navBtn = e.target.closest('[data-view="discover"], [data-go="discover"]');
    if (navBtn) {
      setTimeout(() => {
        renderDiscoveryControlsUI(getSavedPlan());
        renderTopBoostBanners();
      }, 60);
    }
  });

  function init() {
    injectPremiumStyles();
    updateButtonsAndStudio(getSavedPlan());
    if (boostInterval) clearInterval(boostInterval);
    boostInterval = setInterval(function () {
      const plan = getSavedPlan();
      if (document.getElementById("rcBoostTimer")) {
        renderBoostState(plan);
      } else {
        renderTopBoostBanners();
      }
    }, 1000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();

/* =========================================================
   10-SECOND PAID & BOOSTED USERS ROTATION FOR TOP CARD
   ========================================================= */
let rcPaidRotationTimer = null;
let rcPaidRotationIndex = 0;

function getPaidAndBoostedRotationPool() {
  const pool = [];
  const currentPlan = (localStorage.getItem("rc_demo_plan") || "Free").toLowerCase().trim();
  const boostEndAt = Number(localStorage.getItem("rc_demo_boost_end_at") || 0);
  const boostActive = (currentPlan === "gold" || currentPlan === "vip") && boostEndAt > Date.now();

  if (typeof autoFetchProfileData === "function") {
    const myData = autoFetchProfileData();
    if (myData && (currentPlan === "gold" || currentPlan === "vip" || boostActive)) {
      pool.push({
        ...myData,
        plan: currentPlan === "vip" ? "vip" : "gold",
        isVip: currentPlan === "vip",
        isBoosted: boostActive
      });
    }
  }

  if (Array.isArray(window.profiles)) {
    window.profiles.forEach((p) => {
      if (!p || !p.name) return;
      const pPlan = String(p.plan || (p.isVip ? "vip" : "")).toLowerCase().trim();
      const isPaid = pPlan === "vip" || pPlan === "gold" || p.isBoosted || p.verified;
      const alreadyAdded = pool.some(
        (item) => String(item.name || "").trim().toLowerCase() === String(p.name).trim().toLowerCase()
      );
      if (isPaid && !alreadyAdded) {
        pool.push({
          ...p,
          plan: pPlan || (p.verified ? "gold" : "")
        });
      }
    });
  }

  return pool;
}

function startPaidCardRotation10s() {
  if (rcPaidRotationTimer) clearInterval(rcPaidRotationTimer);

  const rotateOnce = () => {
    const pool = getPaidAndBoostedRotationPool();
    if (!pool.length) return;

    const picked = pool[rcPaidRotationIndex % pool.length];
    rcPaidRotationIndex = (rcPaidRotationIndex + 1) % pool.length;

    if (typeof window.showMyProfileOnDashboardCard === "function") {
      window.showMyProfileOnDashboardCard(picked);
    }
  };

  rotateOnce();
  rcPaidRotationTimer = setInterval(rotateOnce, 10000);
}

window.startPaidCardRotation10s = startPaidCardRotation10s;

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", startPaidCardRotation10s);
} else {
  startPaidCardRotation10s();
}

/* =========================================================
   RED CHILLI - FINAL PROFILE SCHEMA, CLEAN CARD, AUTO-FETCH & PLAN SYNC
   ========================================================= */

(function injectRedChilliCardFixStyle() {
  if (document.getElementById("rcCardPhotoFixStyle")) return;
  const style = document.createElement("style");
  style.id = "rcCardPhotoFixStyle";
  style.textContent = `
    .person-art.has-photo::before {
      background: linear-gradient(0deg, #241018a8, transparent 65%) !important;
    }
  `;
  document.head.appendChild(style);
})();

window.profileSchema = window.profileSchema || {
  id: "my-profile",
  name: "",
  age: null,
  gender: "",
  city: "",
  intent: "",
  bio: "",
  interestsText: "",
  photo: "",
  photos: ["", "", "", "", "", ""],
  tags: [],
  verified: true,
  color: "linear-gradient(145deg,#efb5c2,#a63b63 60%,#452039)",
  plan: "",
  isVip: false,
  vipBadgeText: "👑 VIP",
  goldBadgeText: "✨ Gold",
  details: {
    interests: [],
    lookingFor: [],
    openTo: [],
    languages: [],
    zodiac: [],
    education: [],
    familyPlans: [],
    communicationStyle: [],
    loveStyle: [],
    pets: [],
    drinking: [],
    smoking: [],
    workout: [],
    socialMedia: []
  }
};

function getPlanBadgeHtml(p) {
  const plan = String(p?.plan || (p?.isVip ? "vip" : "")).toLowerCase().trim();
  if (plan === "vip") {
    return ` <span style="display:inline-flex;align-items:center;justify-content:center;background:#ffbe3b;color:#3b2300;padding:2px 7px;border-radius:999px;font-size:9px;font-weight:800;line-height:1.1;letter-spacing:0.4px;vertical-align:middle;">VIP</span>`;
  }
  if (plan === "gold") {
    return ` <span style="display:inline-flex;align-items:center;justify-content:center;background:#fff0c2;color:#7a4b00;border:1px solid #f3cb69;padding:2px 7px;border-radius:999px;font-size:9px;font-weight:800;line-height:1.1;letter-spacing:0.4px;vertical-align:middle;">GOLD</span>`;
  }
  return "";
}

function getBioUpTo40Words(bio) {
  const clean = String(bio || "").replace(/\s+/g, " ").trim();
  if (!clean) return "Good conversations & new vibes";
  const words = clean.split(" ");
  return words.length > 40 ? words.slice(0, 40).join(" ") + "…" : clean;
}

function personCard(p, kind = "discover") {
  const hasPhoto = Boolean(p.photo);
  const artStyle = hasPhoto
    ? `background:url('${p.photo}') center/cover no-repeat;`
    : `background:${p.color};`;

  const badgeHtml = getPlanBadgeHtml(p);
  const bioText = getBioUpTo40Words(p.bio);
  const cityText = p.city ? ` ${p.city}` : "";
  const genderText =
    p.gender && p.gender !== "Choose gender" && p.gender !== "Prefer not to say"
      ? p.gender
      : "";

  const headerMeta = [cityText, genderText].filter(Boolean).join(" · ");
  const fullSubline = headerMeta ? `${headerMeta} · ${bioText}` : bioText;
  
    const lookingForVal =
    (Array.isArray(p?.details?.lookingFor) && p.details.lookingFor[0]) ||
    p.lookingFor ||
    p.relationshipGoal ||
    p.intent ||
    "Meaningful connection";
  const lookingForHtml = lookingForVal
    ? `<div style="font-size:11px;font-weight:700;color:#b91c1c;margin:3px 0;">💘 ${lookingForVal}</div>`
    : "";


  return `<article class="person"><div class="person-art ${hasPhoto ? "has-photo" : ""}" style="${artStyle}">${hasPhoto ? "" : '<div class="silhouette"></div>'}${p.verified ? '<span class="verified">✓</span>' : ''}<div class="person-name">${p.name}, ${p.age}</div></div><div class="person-body"><strong>${p.name}, ${p.age}${badgeHtml}</strong>${lookingForHtml}<p style="line-height:1.45;word-break:break-word;">${fullSubline}</p><div class="tags">${(p.tags || []).slice(0, 3).map(t => `<span class="tag">${t}</span>`).join("")}</div><div class="person-actions"><button class="circle-btn" data-pass="${p.name}" aria-label="Pass">×</button><button class="circle-btn like" data-like="${p.name}" aria-label="Like">♥</button><button data-message="${p.name}">Say hello</button></div></div></article>`;

}

function findCityInputValue() {
  const candidates = [
    document.getElementById("profileCity"),
    document.getElementById("profile City"),
    document.querySelector('#profileForm [name="city"]'),
    document.querySelector('#profileForm [data-field="city"]')
  ];
  for (const el of candidates) {
    if (el && typeof el.value === "string" && el.value.trim()) {
      return el.value.trim();
    }
  }
  return "";
}

function autoFetchProfileData() {
  const val = (id) => (document.getElementById(id)?.value || "").trim();
  const sel = (key) =>
    Array.isArray(window.profileSelections?.[key])
      ? [...window.profileSelections[key]]
      : [];

  const photos = [1, 2, 3, 4, 5, 6].map((i) => {
    const slot = document.getElementById(`photoSlot${i}`);
    const img = slot?.querySelector("img");
    if (img) return img.currentSrc || img.src || "";
    const bg = slot ? getComputedStyle(slot).backgroundImage : "";
    const match = bg && bg !== "none" ? bg.match(/url\(["']?(.*?)["']?\)/) : null;
    return match ? match[1] : "";
  });

  const interestsText = val("profileInterests");
  const detailsInterests = sel("Interests");
  const tags = (
    detailsInterests.length
      ? detailsInterests
      : interestsText
        ? interestsText.split(",").map((t) => t.trim()).filter(Boolean)
        : []
  ).slice(0, 3);

  const fetchedCity = findCityInputValue();

  profileSchema.name = val("profileName") || profileSchema.name || "Chilli";
  profileSchema.age = Number(val("profileAge")) || profileSchema.age || 25;
  profileSchema.gender = val("profileGender");
    profileSchema.pronouns = val("profilePronouns");

  profileSchema.city = fetchedCity || profileSchema.city || "";
  profileSchema.intent = val("profileIntent");
  profileSchema.bio = val("profileBio");
  profileSchema.interestsText = interestsText;

  profileSchema.photos = photos;
  profileSchema.photo = photos[0] || "";
  profileSchema.tags = tags;

  profileSchema.details.interests = detailsInterests;
  profileSchema.details.lookingFor = sel("Looking for");
  profileSchema.details.openTo = sel("Open to...");
  profileSchema.details.languages = sel("Add languages");
  profileSchema.details.zodiac = sel("Zodiac");
  profileSchema.details.education = sel("Education");
  profileSchema.details.familyPlans = sel("Family Plans");
  profileSchema.details.communicationStyle = sel("Communication Style");
  profileSchema.details.loveStyle = sel("Love Style");
  profileSchema.details.pets = sel("Pets");
  profileSchema.details.drinking = sel("Drinking");
  profileSchema.details.smoking = sel("Smoking");
  profileSchema.details.workout = sel("Workout");
  profileSchema.details.socialMedia = sel("Social Media");

  profileSchema.vipThemeOn = document.body.getAttribute("data-rc-vip-theme") === "on";
  profileSchema.customTag = document.getElementById("rcCustomTagSelect")?.value || "";
  profileSchema.customAccent = document.getElementById("rcCustomAccentSelect")?.value || "none";
  profileSchema.plan = (document.body.getAttribute("data-rc-plan") || "").toLowerCase();
  profileSchema.isVip = profileSchema.plan === "vip";

  return {
  ...window.profileSchema,
  details: { ...(window.profileSchema.details || {}) }
};
}

function showMyProfileOnDashboardCard(overrideProfile) {
  const data = overrideProfile || autoFetchProfileData();

  const container =
    document.getElementById("dashboardPeople") ||
    document.getElementById("dashboard People");
  if (!container || typeof personCard !== "function") return;

  container.querySelectorAll('[data-my-profile-card="true"]').forEach((el) => el.remove());

  const targetName = String(data.name || "").trim().toLowerCase();
  if (targetName) {
    container.querySelectorAll("article.person").forEach((card) => {
      const heading = (
        card.querySelector(".person-body strong")?.textContent ||
        card.querySelector(".person-name")?.textContent ||
        ""
      )
        .split(",")[0]
        .trim()
        .toLowerCase();

      if (heading === targetName) {
        card.remove();
      }
    });
  }

  const temp = document.createElement("div");
  temp.innerHTML = personCard(data, "discover").trim();
  const cardEl = temp.firstElementChild;
  if (!cardEl) return;

  cardEl.dataset.myProfileCard = "true";
  container.prepend(cardEl);

  if (typeof bindCards === "function") {
    bindCards(container);
  }
}

window.showMyProfileOnDashboardCard = showMyProfileOnDashboardCard;



function bindAutoFetchEvents() {
  const saveBtn =
    document.getElementById("saveProfile") ||
    document.getElementById("save Profile");
  if (saveBtn && !saveBtn.dataset.autoFetchBound) {
    saveBtn.dataset.autoFetchBound = "true";
    saveBtn.addEventListener("click", () => {
      autoFetchProfileData();
      showMyProfileOnDashboardCard();
      
    });
  }



  const form = document.getElementById("profileForm");
  if (form && !form.dataset.autoFetchBound) {
    form.dataset.autoFetchBound = "true";
    form.addEventListener("input", autoFetchProfileData);
    form.addEventListener("change", autoFetchProfileData);
  }

  document.querySelectorAll(".plan-demo").forEach((btn) => {
    if (btn.dataset.planSyncBound) return;
    btn.dataset.planSyncBound = "true";
    btn.addEventListener("click", () => {
      const chosen = String(btn.dataset.plan || "").toLowerCase().trim();
      if (chosen === "vip") {
        profileSchema.plan = "vip";
        profileSchema.isVip = true;
      } else if (chosen === "gold") {
        profileSchema.plan = "gold";
        profileSchema.isVip = false;
      }
      showMyProfileOnDashboardCard();
    });
  });

  document.querySelectorAll('[data-demo="Free plan selected"]').forEach((btn) => {
    if (btn.dataset.planSyncBound) return;
    btn.dataset.planSyncBound = "true";
    btn.addEventListener("click", () => {
      profileSchema.plan = "";
      profileSchema.isVip = false;
      showMyProfileOnDashboardCard();
    });
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => {
    autoFetchProfileData();
    
    bindAutoFetchEvents();
  });
} else {
  autoFetchProfileData();
  bindAutoFetchEvents();
}


/* =========================================
   RED CHILLI - A. USER MANAGEMENT suspend block trigger (Premium.js)
   ========================================= */
(() => {
  "use strict";

  let adminUsers = [
    { id: "USR-201", name: "Aanya", age: 26, status: "Active", emailSubject: "", reason: "", shouldSendModerationEmail: false },
    { id: "USR-202", name: "Meera", age: 24, status: "Active", emailSubject: "", reason: "", shouldSendModerationEmail: false },
    { id: "USR-203", name: "Rahul", age: 29, status: "Blocked", emailSubject: "Account Blocked Notice (USR-203)", reason: "Account restricted by admin", shouldSendModerationEmail: true }
  ];
  window.adminUsers = adminUsers;

  function getUserTbody() {
    if (document.getElementById("adminUsersTbody")) {
      return document.getElementById("adminUsersTbody");
    }
    const adminSection = document.getElementById("view-admin");
    if (!adminSection) return null;
    const firstTableBody = adminSection.querySelector("table tbody");
    if (firstTableBody) {
      firstTableBody.id = "adminUsersTbody";
    }
    return firstTableBody;
  }

  function escapeUserText(val) {
    return String(val ?? "").replace(/[&<>"']/g, ch => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    }[ch]));
  }

  function renderStatusBadge(status) {
    if (status === "Blocked") {
      return `<span class="badge pending" style="background:#ffe8ec;color:#bd1239">Blocked</span>`;
    }
    if (status === "Suspended") {
      return `<span class="badge pending">Suspended</span>`;
    }
    return `<span class="badge">Active</span>`;
  }

  function renderActionButtons(user) {
    if (user.status === "Active") {
      return `
        <button type="button" class="btn-light admin-user-btn" data-uid="${escapeUserText(user.id)}" data-next="Blocked">Block</button>
        <button type="button" class="btn-light admin-user-btn" data-uid="${escapeUserText(user.id)}" data-next="Suspended">Suspend</button>
      `;
    }
    return `
      <button type="button" class="btn-light admin-user-btn" data-uid="${escapeUserText(user.id)}" data-next="Active">Unblock</button>
    `;
  }

  function openChromeStyleReasonPopup(user, nextStatus) {
    return new Promise((resolve) => {
      const existing = document.getElementById("rcChromeReasonPopup");
      if (existing) existing.remove();

      const hostName = window.location.host || "localhost:7700";

      const defaultSubject =
        nextStatus === "Blocked"
          ? `Account Blocked Notice (${user.id})`
          : `Account Suspension Notice (${user.id})`;

      const defaultReason =
        nextStatus === "Blocked"
          ? "नियमों या सुरक्षा कारणों से अकाउंट ब्लॉक कर दिया गया है।"
          : "नियमों या सुरक्षा समीक्षा के कारण अकाउंट सस्पेंड किया गया है।";

      const backdrop = document.createElement("div");
      backdrop.id = "rcChromeReasonPopup";
      backdrop.style.cssText = [
        "position:fixed",
        "inset:0",
        "background:rgba(0,0,0,0.45)",
        "z-index:99999",
        "display:flex",
        "align-items:center",
        "justify-content:center",
        "padding:14px",
        "box-sizing:border-box",
        "font-family:Roboto,'Segoe UI',Arial,sans-serif"
      ].join(";");

      backdrop.innerHTML = `
        <div style="background:#f8f9fa;color:#1f1f1f;width:100%;max-width:none;min-height:680px;display:flex;flex-direction:column;justify-content:space-between;border-radius:28px;padding:28px 24px 24px;box-sizing:border-box;box-shadow:0 12px 36px rgba(0,0,0,0.25);">
          <div>
            <div style="font-size:24px;font-weight:500;color:#1f1f1f;margin-bottom:18px;line-height:1.3;word-break:break-word;">
              ${escapeUserText(hostName)} says
            </div>

            <div style="font-size:20px;font-weight:400;color:#1f1f1f;margin-bottom:22px;line-height:1.5;word-break:break-word;">
              Mark ${escapeUserText(user.name)} (${escapeUserText(user.id)}) as ${escapeUserText(nextStatus)}? (Reason खाली भी हो तो OK हमेशा काम करेगा।)
            </div>

            <div style="margin-bottom:18px;">
              <label for="rcPopupSubject" style="display:block;font-size:16px;font-weight:500;color:#444746;margin-bottom:8px;">
                Subject
              </label>
              <input id="rcPopupSubject" type="text"
                value="${escapeUserText(user.emailSubject || defaultSubject)}"
                style="width:100%;box-sizing:border-box;padding:12px 14px;border:none;border-bottom:2px solid #0b57d0;border-radius:6px 6px 0 0;background:#ffffff;color:#1f1f1f;font-family:Roboto,'Segoe UI',Arial,sans-serif;font-size:19px;line-height:1.45;outline:none;" />
            </div>

            <div style="margin-bottom:24px;">
              <label for="rcPopupReason" style="display:block;font-size:16px;font-weight:500;color:#444746;margin-bottom:8px;">
                Reason
              </label>
              <textarea id="rcPopupReason" rows="12"
                placeholder="यहाँ कारण का पैराग्राफ लिखें..."
                style="width:100%;min-height:290px;box-sizing:border-box;padding:14px;border:1px solid #c4c7c5;border-bottom:2px solid #0b57d0;border-radius:10px;background:#ffffff;color:#1f1f1f;font-family:Roboto,'Segoe UI',Arial,sans-serif;font-size:19px;line-height:1.6;resize:vertical;outline:none;">${escapeUserText(user.reason || defaultReason)}</textarea>
            </div>
          </div>

          <div style="display:flex;justify-content:flex-end;gap:14px;padding-top:10px;">
            <button type="button" id="rcPopupCancel"
              style="min-width:96px;padding:12px 22px;border:none;background:transparent;color:#0b57d0;font-family:Roboto,'Segoe UI',Arial,sans-serif;font-size:19px;font-weight:500;border-radius:999px;cursor:pointer;">
              Cancel
            </button>
            <button type="button" id="rcPopupOk"
              style="min-width:96px;padding:12px 24px;border:none;background:transparent;color:#0b57d0;font-family:Roboto,'Segoe UI',Arial,sans-serif;font-size:19px;font-weight:500;border-radius:999px;cursor:pointer;">
              OK
            </button>
          </div>
        </div>
      `;

      document.body.appendChild(backdrop);

      const subjectInput = backdrop.querySelector("#rcPopupSubject");
      const reasonInput = backdrop.querySelector("#rcPopupReason");

      const closePopup = (payload) => {
        backdrop.remove();
        resolve(payload);
      };

      backdrop.querySelector("#rcPopupCancel").addEventListener("click", () => closePopup(null));
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) closePopup(null);
      });

      backdrop.querySelector("#rcPopupOk").addEventListener("click", () => {
        const subjectVal = (subjectInput?.value || "").trim();
        const reasonVal = (reasonInput?.value || "").trim();
        closePopup({
          subject: subjectVal,
          reason: reasonVal
        });
      });
    });
  }

  window.updateAdminUserStatus = async function (userId, nextStatus) {
    const user = window.adminUsers.find(u => u.id === userId);
    if (!user) return;

    if (nextStatus === "Active") {
      user.status = "Active";
      user.emailSubject = "";
      user.reason = "";
      user.shouldSendModerationEmail = false;
    } else {
      const result = await openChromeStyleReasonPopup(user, nextStatus);
      if (!result) return;

      user.status = nextStatus;
      user.emailSubject = result.subject;
      user.reason = result.reason;
      user.shouldSendModerationEmail = result.reason.length > 0;
    }

    if (typeof window.renderAdminUserManagement === "function") {
      window.renderAdminUserManagement();
    }

    if (typeof window.toast === "function") {
      window.toast(`${user.name} (${user.id}) is now ${nextStatus}`);
    }
  };

  window.renderAdminUserManagement = function () {
    const tbody = getUserTbody();
    if (!tbody) return;

    tbody.innerHTML = window.adminUsers.map(u => `
      <tr>
        <td>${escapeUserText(u.id)}</td>
        <td>${escapeUserText(u.name)} (${escapeUserText(u.age)})</td>
        <td>${renderStatusBadge(u.status)}</td>
        <td>${renderActionButtons(u)}</td>
      </tr>
    `).join("");

    tbody.querySelectorAll(".admin-user-btn").forEach(btn => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        const uid = btn.dataset.uid;
        const next = btn.dataset.next;
        window.updateAdminUserStatus(uid, next);
      });
    });
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", window.renderAdminUserManagement);
  } else {
    window.renderAdminUserManagement();
  }
})();







/* -----------------------------------------
// red chili : PROFILE & USER MGMT LOCK GUARD
// -----------------------------------------*/


(() => {
  "use strict";

  // 1. Central Admin Users List (Demo + Profile Sync)
  window.adminUsers = Array.isArray(window.adminUsers) && window.adminUsers.length
    ? window.adminUsers
    : [
        { id: "USR-201", name: "Aanya", age: 26, status: "Active", reason: "" },
        { id: "USR-202", name: "Meera", age: 24, status: "Active", reason: "" },
        { id: "USR-203", name: "Rahul", age: 29, status: "Blocked", reason: "Account restricted by admin" }
      ];

  // Current active/logged-in user tracker (set when profile is saved)
  window.rcCurrentUser = window.rcCurrentUser || null;

  // -----------------------------------------
  // WIRE 1: Profile Form -> A. User Management
  // -----------------------------------------
  function syncProfileToAdminUsers() {
    const nameEl = document.getElementById("profileName");
    const ageEl = document.getElementById("profileAge");
    if (!nameEl || !ageEl) return;

    const name = String(nameEl.value || "").trim();
    const age = Number(ageEl.value || 0);

    // Ignore default placeholder or invalid age
    if (!name || name === "Chilli" || age < 18 || age > 100) return;

    const existingId = window.rcCurrentUser?.id;
    let record = existingId
      ? window.adminUsers.find(u => u.id === existingId)
      : window.adminUsers.find(u => u.name.toLowerCase() === name.toLowerCase());

    if (record) {
      record.name = name;
      record.age = age;
    } else {
      const nextNum = 201 + window.adminUsers.length;
      record = {
        id: "USR-" + nextNum,
        name,
        age,
        status: "Active",
        reason: ""
      };
      window.adminUsers.push(record);
    }

    window.rcCurrentUser = {
      id: record.id,
      name: record.name,
      age: record.age
    };

    if (typeof window.renderAdminUserManagement === "function") {
      window.renderAdminUserManagement();
    }
  }

  function bindProfileSaveWire() {
    const saveBtn = document.getElementById("saveProfile");
    if (!saveBtn || saveBtn.dataset.rcProfileWired === "true") return;
    saveBtn.dataset.rcProfileWired = "true";

    saveBtn.addEventListener("click", () => {
      // Run slightly after existing profile handler so validation/UI updates first
      setTimeout(syncProfileToAdminUsers, 50);
    });
  }

  // -----------------------------------------
  // WIRE 2: Block / Suspend Reason + Action Lock
  // -----------------------------------------
  function getCurrentUserRestriction() {
    if (!window.rcCurrentUser?.id) return null;
    const found = window.adminUsers.find(u => u.id === window.rcCurrentUser.id);
    if (!found) return null;

    if (found.status === "Blocked" || found.status === "Suspended") {
      return {
        status: found.status,
        reason: found.reason || (
          found.status === "Suspended"
            ? "आपका अकाउंट अस्थायी रूप से सस्पेंड कर दिया गया है।"
            : "आपका अकाउंट ब्लॉक कर दिया गया है।"
        )
      };
    }
    return null;
  }

  function showRestrictionNotice(info) {
    const msg =
      `Account ${info.status}: ${info.reason}\n` +
      `इस स्थिति में कॉल, चैट या कॉइन खर्च करने की सुविधा बंद है।`;

    if (typeof window.openCoinAlertModal === "function") {
      window.openCoinAlertModal(msg);
    } else if (typeof window.toast === "function") {
      window.toast(`${info.status}: ${info.reason}`);
    } else {
      alert(msg);
    }
  }

  // Guard key actions: Audio Call, Chat, and Coin Spending
  function installRestrictionGuards() {
    if (typeof window.openAudioCall === "function" && !window.openAudioCall._rcGuarded) {
      const origOpenAudioCall = window.openAudioCall;
      const guardedAudioCall = function (...args) {
        const lock = getCurrentUserRestriction();
        if (lock) {
          showRestrictionNotice(lock);
          return false;
        }
        return origOpenAudioCall.apply(this, args);
      };
      guardedAudioCall._rcGuarded = true;
      window.openAudioCall = guardedAudioCall;
    }

    document.querySelectorAll(".buy-coins").forEach(btn => {
      if (btn.dataset.rcLockGuarded === "true") return;
      btn.dataset.rcLockGuarded = "true";

      btn.addEventListener("click", function (e) {
        const lock = getCurrentUserRestriction();
        if (lock) {
          e.preventDefault();
          e.stopImmediatePropagation();
          showRestrictionNotice(lock);
          return false;
        }
      }, true);
    });


    const premiumActionSelectors = [
      "[data-preview-plan]",
      "[data-plan]",
      ".preview-gold",
      ".preview-vip",
      ".profile-boost-btn",
      ".vip-theme-btn",
      ".priority-support-btn",
      "#view-premium button"
    ];

    document.querySelectorAll(premiumActionSelectors.join(",")).forEach(btn => {
      if (btn.closest("#view-admin") || btn.classList.contains("close")) return;
      if (btn.dataset.rcPremiumGuarded === "true") return;
      btn.dataset.rcPremiumGuarded = "true";

      btn.addEventListener("click", function (e) {
        const lock = getCurrentUserRestriction();
        if (lock) {
          e.preventDefault();
          e.stopImmediatePropagation();
          showRestrictionNotice(lock);
          return false;
        }
      }, true);
    });



    if (typeof window.openChatWindow === "function" && !window.openChatWindow._rcGuarded) {
      const origOpenChatWindow = window.openChatWindow;
      const guardedChatWindow = function (...args) {
        const lock = getCurrentUserRestriction();
        if (lock) {
          showRestrictionNotice(lock);
          return false;
        }
        return origOpenChatWindow.apply(this, args);
      };
      guardedChatWindow._rcGuarded = true;
      window.openChatWindow = guardedChatWindow;
    }

    if (typeof window.spendCoins === "function" && !window.spendCoins._rcGuarded) {
      const origSpendCoins = window.spendCoins;
      const guardedSpendCoins = function (...args) {
        const lock = getCurrentUserRestriction();
        if (lock) {
          showRestrictionNotice(lock);
          return false;
        }
        return origSpendCoins.apply(this, args);
      };
      guardedSpendCoins._rcGuarded = true;
      window.spendCoins = guardedSpendCoins;
    }
  }

  // Attach default reason when admin blocks/suspends a user
  const origUpdateStatus = window.updateAdminUserStatus;
  if (typeof origUpdateStatus === "function" && !origUpdateStatus._rcReasonWrapped) {
    const wrappedStatusUpdate = function (userId, nextStatus) {
      const target = window.adminUsers.find(u => u.id === userId);
      const prevStatus = target?.status;
      const prevReason = target?.reason;

      if (target && (nextStatus === "Blocked" || nextStatus === "Suspended")) {
        target.reason = nextStatus === "Suspended"
          ? "नियमों या सुरक्षा समीक्षा के कारण अकाउंट सस्पेंड किया गया है।"
          : "गंभीर उल्लंघन या सुरक्षा कारणों से अकाउंट ब्लॉक किया गया है।";
      } else if (target && nextStatus === "Active") {
        target.reason = "";
      }

      const res = origUpdateStatus.apply(this, arguments);

      // Revert reason if user cancelled confirmation
      if (target && target.status === prevStatus) {
        target.reason = prevReason;
      }
      return res;
    };
    wrappedStatusUpdate._rcReasonWrapped = true;
    window.updateAdminUserStatus = wrappedStatusUpdate;
  }

  function initWires() {
    bindProfileSaveWire();
    installRestrictionGuards();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initWires);
  } else {
    initWires();
  }
})();





// --- B. PROVIDER MANAGEMENT (PERSISTENT SERVICES + BIG PROFILE CARD + KYC PREVIEW IN PDF) ---

(() => {
  "use strict";

  const PROVIDER_STORAGE_KEY = "rc_admin_providers_v4";

  const defaultProviders = [
    {
      id: "PRV-501",
      uid: "",
      userCode: "",
      email: "",
      name: "Priya Sharma",
      age: "",
      bio: "",
      gender: "",
      phone: "",
      interests: "",
      service: "Audio (₹20/5m)",
      servicesList: ["Audio Session (₹20 / 5 min)"],
      photoUrl: "",
      kycFileName: "Not uploaded",
      kycFileDataUrl: "",
      checkStatus: "Verified",
      isActive: true,
      note: ""
    },
    {
      id: "PRV-502",
      uid: "",
      userCode: "",
      email: "",
      name: "Neha Gupta",
      age: "",
      bio: "",
      gender: "",
      phone: "",
      interests: "",
      service: "Video (₹50/5m)",
      servicesList: ["Video Session (₹50 / 5 min)"],
      photoUrl: "",
      kycFileName: "Not uploaded",
      kycFileDataUrl: "",
      checkStatus: "Pending",
      isActive: false,
      note: ""
    }
  ];

  function loadProviders() {
    try {
      const saved = JSON.parse(sessionStorage.getItem(PROVIDER_STORAGE_KEY) || "null");
      if (Array.isArray(saved) && saved.length) return saved;
    } catch (_) {}
    return defaultProviders.map((p) => ({ ...p }));
  }

  function saveProviders() {
    try {
      sessionStorage.setItem(PROVIDER_STORAGE_KEY, JSON.stringify(window.adminProviders));
    } catch (_) {}
  }

  window.adminProviders = loadProviders();

  function escapeProvText(val) {
    return String(val ?? "").replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    }[ch]));
  }

  function extractRealAuthUid(src) {
    const candidates = [
      src?.firebaseUid,
      src?.authUid,
      window.firebaseAuthUser?.uid,
      window.currentFirebaseUser?.uid,
      src?.uid,
      src?.id
    ];
    for (const raw of candidates) {
      const val = String(raw || "").trim();
      if (!val) continue;
      if (/^usr[-_]/i.test(val) || /^prv[-_]/i.test(val)) continue;
      return val;
    }
    return "";
  }

  function extractAppUserCode(src) {
    const candidates = [src?.userCode, src?.id, src?.uid];
    for (const raw of candidates) {
      const val = String(raw || "").trim();
      if (/^usr[-_]/i.test(val)) return val;
    }
    return "";
  }

  function getStrictProviderTbody() {
    const input = document.getElementById("adminProviderSearch");
    if (input) {
      let parent = input.parentElement;
      for (let i = 0; i < 4 && parent; i++) {
        const tb = parent.querySelector("table tbody");
        if (tb && tb.id !== "adminUsersTbody") {
          tb.id = "adminProvidersTbody";
          return tb;
        }
        parent = parent.parentElement;
      }
    }

    const candidates = Array.from(document.querySelectorAll("h1, h2, h3, h4, div, p, span, strong"));
    const heading = candidates.find((el) =>
      /^\s*b\.\s*provider\s*management\b/i.test((el.textContent || "").trim())
    );
    if (!heading) return null;

    let box = heading.parentElement;
    for (let i = 0; i < 4 && box; i++) {
      const tb = box.querySelector("table tbody");
      if (tb && tb.id !== "adminUsersTbody") {
        tb.id = "adminProvidersTbody";
        return tb;
      }
      box = box.parentElement;
    }
    return null;
  }

  function readSelectedServicesFromDom() {
    const list = [];
    const audioEl = document.getElementById("serviceAudio");
    const videoEl = document.getElementById("serviceVideo");
    const chatEl = document.getElementById("serviceChat");

    const audioRate = (document.getElementById("audioRate")?.value || "20").trim();
    const videoRate = (document.getElementById("videoRate")?.value || "50").trim();

    if (audioEl?.checked) list.push(`Audio Session (₹${audioRate}/5m)`);
    if (videoEl?.checked) list.push(`Video Session (₹${videoRate}/5m)`);
    if (chatEl?.checked) list.push("Paid Chat");

    return list;
  }

  function captureDomProviderExtras() {
    const photoImg =
      document.querySelector("#providerPhotoPreviewBox img") ||
      document.querySelector("#providerCardAvatar img") ||
      document.querySelector("#photoSlot1 img") ||
      document.querySelector("#profileAvatar img");
    const photoUrl = photoImg?.currentSrc || photoImg?.src || "";

    const kycInput = document.getElementById("providerKyc");
    const kycFile = kycInput?.files?.[0] || null;
    const kycFileName = kycFile?.name || "";

    const servicesList = readSelectedServicesFromDom();

    const bio = (document.getElementById("profileBio")?.value || "").trim();
    const gender = (document.getElementById("profileGender")?.value || "").trim();
    const phone = (document.getElementById("profilePhone")?.value || "").trim();
    const interests = (document.getElementById("profileInterests")?.value || "").trim();

    return { photoUrl, kycFile, kycFileName, servicesList, bio, gender, phone, interests };
  }

  window.syncProfileToAdminProviders = function (profileData) {
    const src = profileData || window.rcCurrentUser || null;
    if (!src) return;

    const rawName = String(src.fullName || src.name || src.displayName || "").trim();
    const realUid = extractRealAuthUid(src);
    const appUserCode = extractAppUserCode(src);
    const email = String(src.email || "").trim();
    const age = String(src.age || document.getElementById("profileAge")?.value || "").trim();
    const extras = captureDomProviderExtras();

    const hasDomServiceCheckboxes = Boolean(
      document.getElementById("serviceAudio") ||
      document.getElementById("serviceVideo") ||
      document.getElementById("serviceChat")
    );

    const wantsProvider = Boolean(
      src.isProvider ||
      src.providerService ||
      src.service ||
      src.becomeProvider ||
      extras.servicesList.length
    );

    if (!wantsProvider && !rawName && !realUid && !appUserCode) return;

    const cleanBaseName = rawName.replace(/\s*\(\d+\)\s*$/, "").trim();
    const formattedName = cleanBaseName
      ? (age ? `${cleanBaseName} (${age})` : cleanBaseName)
      : "";

    const existing = window.adminProviders.find(
      (p) =>
        (realUid && p.uid === realUid) ||
        (appUserCode && p.userCode === appUserCode) ||
        (cleanBaseName && p.name.replace(/\s*\(\d+\)\s*$/, "").trim().toLowerCase() === cleanBaseName.toLowerCase())
    );

    const resolveServiceText = (currentExisting) => {
      if (extras.servicesList.length > 0) {
        return extras.servicesList.join(", ");
      }
      if (!hasDomServiceCheckboxes && Array.isArray(currentExisting?.servicesList) && currentExisting.servicesList.length > 0) {
        return currentExisting.servicesList.join(", ");
      }
      if (src.providerService || src.service) {
        return String(src.providerService || src.service).trim();
      }
      return currentExisting?.service || "Audio (₹20/5m)";
    };

    const applyFields = (target, isNew = false) => {
      if (formattedName) target.name = formattedName;
      if (age) target.age = age;
      if (realUid) target.uid = realUid;
      if (appUserCode) target.userCode = appUserCode;
      if (email) target.email = email;

      const resolvedService = resolveServiceText(isNew ? null : target);
      target.service = resolvedService;
      if (extras.servicesList.length > 0) {
        target.servicesList = extras.servicesList.slice();
      } else if (!target.servicesList || !target.servicesList.length) {
        target.servicesList = [resolvedService];
      }

      if (extras.photoUrl) target.photoUrl = extras.photoUrl;
      if (extras.kycFileName) target.kycFileName = extras.kycFileName;
      if (extras.bio) target.bio = extras.bio;
      if (extras.gender) target.gender = extras.gender;
      if (extras.phone) target.phone = extras.phone;
      if (extras.interests) target.interests = extras.interests;

      if (window.rcCurrentUser && typeof window.rcCurrentUser === "object") {
        window.rcCurrentUser.service = target.service;
        window.rcCurrentUser.providerService = target.service;
      }

      if (extras.kycFile && typeof FileReader !== "undefined") {
        const reader = new FileReader();
        reader.onload = () => {
          target.kycFileDataUrl = String(reader.result || "");
          saveProviders();
        };
        reader.readAsDataURL(extras.kycFile);
      }
    };

    if (existing) {
      applyFields(existing, false);
    } else if (wantsProvider && formattedName) {
      const nextNum = 500 + window.adminProviders.length + 1;
      const newProv = {
        id: `PRV-${nextNum}`,
        uid: "",
        userCode: "",
        email,
        name: formattedName,
        age,
        bio: "",
        gender: "",
        phone: "",
        interests: "",
        service: "Audio (₹20/5m)",
        servicesList: ["Audio (₹20/5m)"],
        photoUrl: "",
        kycFileName: "Not uploaded",
        kycFileDataUrl: "",
        checkStatus: "Pending",
        isActive: false,
        note: "Newly synced from profile & provider form — verify details, photo & ID before approval."
      };
      applyFields(newProv, true);
      window.adminProviders.push(newProv);
    }

    saveProviders();
    window.renderAdminProviderManagement();
  };

  function generateProviderPDF(prov, currentStatus, currentNote) {
    const win = window.open("", "_blank", "width=860,height=920");
    if (!win) {
      if (typeof window.toast === "function") {
        window.toast("Please allow pop-up to open PDF verification sheet.");
      }
      return;
    }

    const servicesText = Array.isArray(prov.servicesList) && prov.servicesList.length
      ? prov.servicesList.join(" | ")
      : prov.service;

    const photoHtml = prov.photoUrl
      ? `<img src="${prov.photoUrl}" alt="Provider Photo" style="width:150px;height:150px;object-fit:cover;border-radius:14px;border:2px solid #e11d48;">`
      : `<div style="width:150px;height:150px;border-radius:14px;background:#f3f4f6;display:flex;align-items:center;justify-content:center;color:#6b7280;font-size:13px;border:1px dashed #cbd5e1;">No Photo</div>`;

    const uidDisplay = prov.uid ? prov.uid : "Not linked yet";

    win.document.write(`
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <title>Provider Verification - ${escapeProvText(prov.id)}</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 28px; color: #111827; background: #fff; }
          .head { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #e11d48; padding-bottom: 14px; margin-bottom: 22px; }
          .head h1 { margin: 0; font-size: 22px; color: #be123c; }
          .grid { display: grid; grid-template-columns: 165px 1fr; gap: 22px; margin-bottom: 22px; }
          .box { border: 1px solid #e5e7eb; border-radius: 12px; padding: 16px; margin-bottom: 18px; background: #fafafa; }
          .row { margin-bottom: 8px; font-size: 14px; }
          .print-btn { background: #e11d48; color: #fff; border: 0; padding: 10px 18px; border-radius: 8px; font-size: 14px; font-weight: bold; cursor: pointer; }
          .kyc-btn { background: #0f766e; color: #fff; border: 0; border-radius: 8px; padding: 9px 15px; font-size: 13px; font-weight: 700; cursor: pointer; text-decoration: none; display: inline-block; }
          @media print { .no-print { display: none; } }
        </style>
      </head>
      <body>
        <div class="head">
          <div>
            <h1>RED CHILLI — Provider Verification & Profile Report</h1>
            <div style="font-size:13px;color:#6b7280;margin-top:4px;">Provider ID: <strong>${escapeProvText(prov.id)}</strong> | Status: <strong>${escapeProvText(currentStatus)}</strong></div>
          </div>
          <button class="no-print print-btn" onclick="window.print()">Save / Print PDF</button>
        </div>

        <div class="grid">
          <div>${photoHtml}</div>
          <div class="box" style="margin-bottom:0;">
            <div class="row"><strong>Name:</strong> ${escapeProvText(prov.name)}</div>
            <div class="row"><strong>Age:</strong> ${escapeProvText(prov.age || "Not specified")}</div>
            <div class="row"><strong>Email:</strong> ${escapeProvText(prov.email || "Not provided")}</div>
            <div class="row"><strong>UID:</strong> ${escapeProvText(uidDisplay)}</div>
            <div class="row"><strong>Phone:</strong> ${escapeProvText(prov.phone || "Not provided")}</div>
            <div class="row"><strong>Gender:</strong> ${escapeProvText(prov.gender || "Not provided")}</div>
            <div class="row"><strong>Interests:</strong> ${escapeProvText(prov.interests || "Not provided")}</div>
            <div class="row"><strong>Services / Price:</strong> ${escapeProvText(servicesText)}</div>
          </div>
        </div>

        <div class="box">
          <div class="row" style="margin-bottom:0;"><strong>Bio / About:</strong> ${escapeProvText(prov.bio || "No bio provided.")}</div>
        </div>

        <div class="box">
          <strong>ID / KYC Document Verification</strong>
          <p style="margin:6px 0 10px;font-size:13px;color:#4b5563;">Uploaded File: <strong>${escapeProvText(prov.kycFileName || "Not uploaded")}</strong></p>
          <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
            <button type="button" id="openKycViewerBtn" class="kyc-btn">🔗 Open / Check Uploaded KYC File</button>
            <a id="downloadKycLink" class="kyc-btn" style="background:#1d4ed8;display:none;">⬇ Download KYC File</a>
          </div>
          <div id="kycInlinePreview" style="display:none;margin-top:12px;border-top:1px solid #e5e7eb;padding-top:12px;font-size:13px;color:#374151;"></div>
        </div>

        <div class="box">
          <strong>Admin Review Note</strong>
          <p style="margin:8px 0 0;font-size:14px;color:#1f2937;">${escapeProvText(currentNote || "No note recorded.")}</p>
        </div>

        <script>
          (function() {
            const btn = document.getElementById("openKycViewerBtn");
            const dl = document.getElementById("downloadKycLink");
            const box = document.getElementById("kycInlinePreview");
            const dataUrl = ${JSON.stringify(prov.kycFileDataUrl || "")};
            const fileName = ${JSON.stringify(prov.kycFileName || "Not uploaded")};

            let blobUrl = "";
            if (dataUrl && dataUrl.startsWith("data:")) {
              try {
                const parts = dataUrl.split(",");
                const mimeMatch = parts[0].match(/:(.*?);/);
                const mime = mimeMatch ? mimeMatch[1] : "application/octet-stream";
                const bstr = atob(parts[1] || "");
                const u8arr = new Uint8Array(bstr.length);
                for (let i = 0; i < bstr.length; i++) u8arr[i] = bstr.charCodeAt(i);
                const blob = new Blob([u8arr], { type: mime });
                blobUrl = URL.createObjectURL(blob);
                if (dl) {
                  dl.href = blobUrl;
                  dl.download = fileName || "kyc-document";
                  dl.style.display = "inline-block";
                }
              } catch (_) {}
            }

            if (!btn || !box) return;
            btn.addEventListener("click", function() {
              if (!blobUrl) {
                box.style.display = "block";
                box.innerHTML = "Uploaded File: <strong>" + fileName + "</strong> — No file binary attached in this session.";
                return;
              }
              window.open(blobUrl, "_blank", "noopener");
            });
          })();
        <\/script>
      </body>
      </html>
    `);
    win.document.close();
  }

  function openProviderReviewModal(prov, mode = "review") {
    document.getElementById("rcProviderManageOverlay")?.remove();

    const overlay = document.createElement("div");
    overlay.id = "rcProviderManageOverlay";
    overlay.style.cssText =
      "position:fixed;inset:0;background:rgba(0,0,0,0.6);display:flex;align-items:center;justify-content:center;z-index:99999;padding:12px;";

    const initialStatus = mode === "approve" ? "Verified" : (prov.checkStatus || "Pending");
    const photoThumb = prov.photoUrl
      ? `<img src="${prov.photoUrl}" alt="Photo" style="width:104px;height:104px;border-radius:16px;object-fit:cover;border:2px solid #e11d48;flex-shrink:0;">`
      : `<div style="width:104px;height:104px;border-radius:16px;background:#ffe4e6;color:#be123c;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:15px;flex-shrink:0;">No Photo</div>`;

    const uidDisplay = prov.uid ? prov.uid : "Not linked yet";

    overlay.innerHTML = `
      <div style="background:#fffdf9;color:#111827;width:100%;max-width:780px;max-height:92vh;overflow-y:auto;border-radius:20px;padding:26px;box-shadow:0 24px 60px rgba(0,0,0,0.35);border:1px solid #ece6dc;font-size:16px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:16px;">
          <div style="font-size:22px;font-weight:800;">
            ${mode === "approve" ? "Provider Approval & Profile Verification" : "Provider Management"}
          </div>
          <button type="button" id="rcProvPdfBtn" style="background:#1d4ed8;color:#fff;border:0;border-radius:10px;padding:10px 16px;font-size:14px;font-weight:700;cursor:pointer;">
            📄 PDF
          </button>
        </div>

        <div style="display:flex;gap:18px;align-items:flex-start;background:#f9f6f0;border:1px solid #e6dfd3;border-radius:16px;padding:18px;margin-bottom:18px;font-size:16px;line-height:1.65;">
          ${photoThumb}
          <div style="flex:1;min-width:0;">
            <div style="font-size:17px;"><strong>ID:</strong> ${escapeProvText(prov.id)} | <strong>Name:</strong> ${escapeProvText(prov.name)}</div>
            <div><strong>Service / Price:</strong> ${escapeProvText(prov.service)}</div>
            <div><strong>ID / KYC File:</strong> ${escapeProvText(prov.kycFileName || "Not uploaded")}</div>
            <div><strong>UID / Email:</strong> ${escapeProvText(uidDisplay)}${prov.email ? " · " + escapeProvText(prov.email) : ""}</div>
            ${prov.phone ? `<div><strong>Phone:</strong> ${escapeProvText(prov.phone)}</div>` : ""}
            ${prov.interests ? `<div><strong>Interests:</strong> ${escapeProvText(prov.interests)}</div>` : ""}
            ${prov.bio ? `<div style="margin-top:6px;color:#374151;"><strong>Bio:</strong> ${escapeProvText(prov.bio)}</div>` : ""}
          </div>
        </div>

        <label style="display:block;font-size:15px;font-weight:700;margin-bottom:6px;">Verification / Status</label>
        <select id="rcProvStatusSelect" style="width:100%;padding:12px 14px;border:1px solid #cbd5e1;border-radius:10px;font-size:16px;margin-bottom:14px;background:#fff;">
          <option value="Verified" ${initialStatus === "Verified" ? "selected" : ""}>Verified (Approved & Active)</option>
          <option value="Pending" ${initialStatus === "Pending" ? "selected" : ""}>Pending (ID & Age Check)</option>
          <option value="Suspended" ${initialStatus === "Suspended" ? "selected" : ""}>Suspended (Hold / Issue)</option>
        </select>

        <label style="display:block;font-size:15px;font-weight:700;margin-bottom:6px;">Profile Issue / Verification Note</label>
        <textarea id="rcProvNoteInput" rows="4" placeholder="Write verification checks, photo/ID status, or any issue..." style="width:100%;padding:12px 14px;border:1px solid #cbd5e1;border-radius:10px;font-size:16px;line-height:1.45;resize:vertical;margin-bottom:18px;background:#fff;">${escapeProvText(prov.note || "")}</textarea>

        <div style="display:flex;justify-content:flex-end;gap:12px;flex-wrap:wrap;">
          <button type="button" id="rcProvCancelBtn" class="btn-light" style="padding:11px 20px;font-size:15px;">Cancel</button>
          <button type="button" id="rcProvSaveBtn" class="btn-red" style="padding:11px 22px;font-size:15px;">
            ${mode === "approve" ? "Confirm & Save" : "OK"}
          </button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    const closeModal = () => overlay.remove();

    overlay.querySelector("#rcProvCancelBtn")?.addEventListener("click", closeModal);
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) closeModal();
    });

    overlay.querySelector("#rcProvPdfBtn")?.addEventListener("click", () => {
      const st = overlay.querySelector("#rcProvStatusSelect")?.value || prov.checkStatus;
      const nt = (overlay.querySelector("#rcProvNoteInput")?.value || "").trim();
      generateProviderPDF(prov, st, nt);
    });

    overlay.querySelector("#rcProvSaveBtn")?.addEventListener("click", () => {
      const nextStatus = overlay.querySelector("#rcProvStatusSelect")?.value || "Pending";
      const nextNote = (overlay.querySelector("#rcProvNoteInput")?.value || "").trim();

      prov.checkStatus = nextStatus;
      prov.isActive = nextStatus === "Verified";
      prov.note = nextNote;

      saveProviders();
      closeModal();
      window.renderAdminProviderManagement();

      if (typeof window.toast === "function") {
        window.toast(`${prov.name} (${prov.id}) updated to ${nextStatus}`);
      }
    });
  }

  function renderProviderBadge(status) {
    if (status === "Verified") {
      return `<span class="badge">Verified</span>`;
    }
    if (status === "Suspended") {
      return `<span class="badge pending" style="background:#ffe8ec;color:#bd1239">Suspended</span>`;
    }
    return `<span class="badge pending">Pending</span>`;
  }

  function renderProviderAction(prov) {
    if (prov.checkStatus === "Pending") {
      return `<button type="button" class="btn-primary admin-prov-approve" data-pid="${escapeProvText(prov.id)}">Approve</button>`;
    }
    return `<button type="button" class="btn-light admin-prov-manage" data-pid="${escapeProvText(prov.id)}">Manage</button>`;
  }

  window.approveAdminProvider = function (providerId) {
    const prov = window.adminProviders.find((p) => p.id === providerId);
    if (!prov) return;
    openProviderReviewModal(prov, "approve");
  };

  window.manageAdminProvider = function (providerId) {
    const prov = window.adminProviders.find((p) => p.id === providerId);
    if (!prov) return;
    openProviderReviewModal(prov, "manage");
  };

  window.renderAdminProviderManagement = function () {
    const tbody = getStrictProviderTbody();
    if (!tbody || tbody.id === "adminUsersTbody") return;

    tbody.innerHTML = window.adminProviders.map((p) => `
      <tr>
        <td style="font-size:15px;">${escapeProvText(p.id)}</td>
        <td style="font-size:15px;">${escapeProvText(p.name)}</td>
        <td style="font-size:15px;">${escapeProvText(p.service)}</td>
        <td>${renderProviderBadge(p.checkStatus)}</td>
        <td>${renderProviderAction(p)}</td>
      </tr>
    `).join("");

    tbody.querySelectorAll(".admin-prov-approve").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        window.approveAdminProvider(btn.dataset.pid);
      });
    });

    tbody.querySelectorAll(".admin-prov-manage").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        window.manageAdminProvider(btn.dataset.pid);
      });
    });

    if (typeof window.applyProviderSearchHighlight === "function") {
      window.applyProviderSearchHighlight();
    }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", window.renderAdminProviderManagement);
  } else {
    window.renderAdminProviderManagement();
  }
})();




// =====================================================================
// [B. PROVIDER MANAGEMENT & CLEAN UID + EMAIL SYNC]
// =====================================================================
(() => {
  "use strict";

  const PROVIDER_STORAGE_KEY = "rc_admin_providers_v5";

  const defaultProviders = [
    {
      id: "PRV-501",
      uid: "",
      userCode: "",
      email: "",
      isSelfProvider: false,
      name: "Priya Sharma",
      age: "",
      bio: "",
      gender: "",
      phone: "",
      interests: "",
      service: "Audio (₹20/5m)",
      servicesList: ["Audio Session (₹20 / 5 min)"],
      photoUrl: "",
      kycFileName: "Not uploaded",
      kycFileDataUrl: "",
      checkStatus: "Verified",
      isActive: true,
      note: ""
    },
    {
      id: "PRV-502",
      uid: "",
      userCode: "",
      email: "",
      isSelfProvider: false,
      name: "Neha Gupta",
      age: "",
      bio: "",
      gender: "",
      phone: "",
      interests: "",
      service: "Video (₹50/5m)",
      servicesList: ["Video Session (₹50 / 5 min)"],
      photoUrl: "",
      kycFileName: "Not uploaded",
      kycFileDataUrl: "",
      checkStatus: "Pending",
      isActive: false,
      note: ""
    }
  ];

  function isSeedDemoProvider(prov) {
    if (!prov) return false;
    if (prov.isSelfProvider === true) return false;
    const idUpper = String(prov.id || "").trim().toUpperCase();
    const nameLower = String(prov.name || "").trim().toLowerCase();
    if (idUpper === "PRV-501" && nameLower.startsWith("priya sharma")) return true;
    if (idUpper === "PRV-502" && nameLower.startsWith("neha gupta")) return true;
    return false;
  }

  function loadProviders() {
    try {
      const saved = JSON.parse(sessionStorage.getItem(PROVIDER_STORAGE_KEY) || "null");
      if (Array.isArray(saved) && saved.length) {
        return saved.map((p) => {
          const item = { ...p };
          if (isSeedDemoProvider(item)) {
            item.uid = "";
            item.email = "";
            item.isSelfProvider = false;
          }
          return item;
        });
      }
    } catch (_) {}
    return defaultProviders.map((p) => ({ ...p }));
  }

  function saveProviders() {
    try {
      sessionStorage.setItem(PROVIDER_STORAGE_KEY, JSON.stringify(window.adminProviders));
    } catch (_) {}
  }

  window.adminProviders = loadProviders();

  function escapeProvText(val) {
    return String(val ?? "").replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    }[ch]));
  }

  function getAuthAndGoogleIdentity() {
    let gUser = {};
    try {
      gUser = JSON.parse(localStorage.getItem("rc_google_user") || "{}") || {};
    } catch (_) {}

    let qEmail = "";
    let qName = "";
    let qPhoto = "";
    try {
      const params = new URLSearchParams(window.location.search || "");
      qEmail = (params.get("gemail") || "").trim();
      qName = (params.get("gname") || "").trim();
      qPhoto = (params.get("gphoto") || "").trim();
    } catch (_) {}

    const authUser =
      (typeof window.firebase !== "undefined" &&
        typeof window.firebase.auth === "function" &&
        window.firebase.auth().currentUser) ||
      window.firebaseAuthUser ||
      window.currentFirebaseUser ||
      null;

    const rawUid = String(
      authUser?.uid ||
      gUser?.uid ||
      window.rcCurrentUser?.firebaseUid ||
      window.rcCurrentUser?.authUid ||
      ""
    ).trim();

    const cleanUid =
      rawUid && !/^usr[-_]/i.test(rawUid) && !/^prv[-_]/i.test(rawUid)
        ? rawUid
        : "";

    const email = String(
      authUser?.email ||
      gUser?.email ||
      qEmail ||
      window.rcCurrentUser?.email ||
      ""
    ).trim();

    const name = String(
      authUser?.displayName ||
      gUser?.name ||
      qName ||
      ""
    ).trim();

    const photo = String(
      authUser?.photoURL ||
      gUser?.photo ||
      qPhoto ||
      ""
    ).trim();

    return { uid: cleanUid, email, name, photo };
  }

  function extractAppUserCode(src) {
    const candidates = [src?.userCode, src?.id, src?.uid];
    for (const raw of candidates) {
      const val = String(raw || "").trim();
      if (/^usr[-_]/i.test(val)) return val;
    }
    return "";
  }

  function getStrictProviderTbody() {
    const input = document.getElementById("adminProviderSearch");
    if (input) {
      let parent = input.parentElement;
      for (let i = 0; i < 4 && parent; i++) {
        const tb = parent.querySelector("table tbody");
        if (tb && tb.id !== "adminUsersTbody") {
          tb.id = "adminProvidersTbody";
          return tb;
        }
        parent = parent.parentElement;
      }
    }

    const candidates = Array.from(document.querySelectorAll("h1, h2, h3, h4, div, p, span, strong"));
    const heading = candidates.find((el) =>
      /^\s*b\.\s*provider\s*management\b/i.test((el.textContent || "").trim())
    );
    if (!heading) return null;

    let box = heading.parentElement;
    for (let i = 0; i < 4 && box; i++) {
      const tb = box.querySelector("table tbody");
      if (tb && tb.id !== "adminUsersTbody") {
        tb.id = "adminProvidersTbody";
        return tb;
      }
      box = box.parentElement;
    }
    return null;
  }

  function readSelectedServicesFromDom() {
    const list = [];
    const audioEl = document.getElementById("serviceAudio");
    const videoEl = document.getElementById("serviceVideo");
    const chatEl = document.getElementById("serviceChat");

    const audioRate = (document.getElementById("audioRate")?.value || "20").trim();
    const videoRate = (document.getElementById("videoRate")?.value || "50").trim();

    if (audioEl?.checked) list.push(`Audio Session (₹${audioRate}/5m)`);
    if (videoEl?.checked) list.push(`Video Session (₹${videoRate}/5m)`);
    if (chatEl?.checked) list.push("Paid Chat");

    return list;
  }

  function captureDomProviderExtras() {
    const photoImg =
      document.querySelector("#providerPhotoPreviewBox img") ||
      document.querySelector("#providerCardAvatar img") ||
      document.querySelector("#photoSlot1 img") ||
      document.querySelector("#profileAvatar img");
    const photoUrl = photoImg?.currentSrc || photoImg?.src || "";

    const kycInput = document.getElementById("providerKyc");
    const kycFile = kycInput?.files?.[0] || null;
    const kycFileName = kycFile?.name || "";

    const servicesList = readSelectedServicesFromDom();

    const bio = (document.getElementById("profileBio")?.value || "").trim();
    const gender = (document.getElementById("profileGender")?.value || "").trim();
    const phone = (document.getElementById("profilePhone")?.value || "").trim();
    const interests = (document.getElementById("profileInterests")?.value || "").trim();

    return { photoUrl, kycFile, kycFileName, servicesList, bio, gender, phone, interests };
  }

  window.syncProfileToAdminProviders = function (profileData) {
    const identity = getAuthAndGoogleIdentity();
    const src = profileData || window.rcCurrentUser || null;

    const domName = (document.getElementById("profileName")?.value || "").trim();
    const rawName = String(
      src?.fullName ||
      src?.name ||
      src?.displayName ||
      domName ||
      identity.name ||
      ""
    ).trim();

    const realUid = String(src?.firebaseUid || src?.authUid || identity.uid || "").trim();
    const cleanUid =
      realUid && !/^usr[-_]/i.test(realUid) && !/^prv[-_]/i.test(realUid)
        ? realUid
        : "";

    const appUserCode = extractAppUserCode(src);
    const email = String(src?.email || identity.email || "").trim();
    const age = String(src?.age || document.getElementById("profileAge")?.value || "").trim();
    const extras = captureDomProviderExtras();

    const hasDomServiceCheckboxes = Boolean(
      document.getElementById("serviceAudio") ||
      document.getElementById("serviceVideo") ||
      document.getElementById("serviceChat")
    );

    const wantsProvider = Boolean(
      src?.isProvider ||
      src?.providerService ||
      src?.service ||
      src?.becomeProvider ||
      extras.servicesList.length
    );

    if (!wantsProvider && !rawName && !cleanUid && !email) return;

    const cleanBaseName = rawName.replace(/\s*\(\d+\)\s*$/, "").trim();
    if (!cleanBaseName || cleanBaseName.toLowerCase() === "chilli") return;

    const formattedName = age ? `${cleanBaseName} (${age})` : cleanBaseName;

    const existing = window.adminProviders.find((p) => {
      if (isSeedDemoProvider(p)) return false;
      if (p.isSelfProvider === true) return true;
      if (cleanUid && p.uid === cleanUid) return true;
      if (appUserCode && p.userCode === appUserCode) return true;
      const pBase = String(p.name || "").replace(/\s*\(\d+\)\s*$/, "").trim().toLowerCase();
      return pBase && pBase === cleanBaseName.toLowerCase();
    });

    const resolveServiceText = (currentExisting) => {
      if (extras.servicesList.length > 0) {
        return extras.servicesList.join(", ");
      }
      if (
        !hasDomServiceCheckboxes &&
        Array.isArray(currentExisting?.servicesList) &&
        currentExisting.servicesList.length > 0
      ) {
        return currentExisting.servicesList.join(", ");
      }
      if (src?.providerService || src?.service) {
        return String(src.providerService || src.service).trim();
      }
      return currentExisting?.service || "Audio (₹20/5m)";
    };

    const applyFields = (target, isNew = false) => {
      target.isSelfProvider = true;
      if (formattedName) target.name = formattedName;
      if (age) target.age = age;
      if (cleanUid) target.uid = cleanUid;
      if (appUserCode) target.userCode = appUserCode;
      if (email) target.email = email;

      const resolvedService = resolveServiceText(isNew ? null : target);
      target.service = resolvedService;
      if (extras.servicesList.length > 0) {
        target.servicesList = extras.servicesList.slice();
      } else if (!target.servicesList || !target.servicesList.length) {
        target.servicesList = [resolvedService];
      }

      const bestPhoto = extras.photoUrl || identity.photo || "";
      if (bestPhoto) target.photoUrl = bestPhoto;
      if (extras.kycFileName) target.kycFileName = extras.kycFileName;
      if (extras.bio) target.bio = extras.bio;
      if (extras.gender) target.gender = extras.gender;
      if (extras.phone) target.phone = extras.phone;
      if (extras.interests) target.interests = extras.interests;

      if (window.rcCurrentUser && typeof window.rcCurrentUser === "object") {
        window.rcCurrentUser.service = target.service;
        window.rcCurrentUser.providerService = target.service;
        if (cleanUid) window.rcCurrentUser.firebaseUid = cleanUid;
        if (email) window.rcCurrentUser.email = email;
      }

      if (extras.kycFile && typeof FileReader !== "undefined") {
        const reader = new FileReader();
        reader.onload = () => {
          target.kycFileDataUrl = String(reader.result || "");
          saveProviders();
        };
        reader.readAsDataURL(extras.kycFile);
      }
    };

    if (existing) {
      applyFields(existing, false);
    } else if (wantsProvider || cleanUid || email) {
      const nextNum = 500 + window.adminProviders.length + 1;
      const newProv = {
        id: `PRV-${nextNum}`,
        uid: cleanUid,
        userCode: appUserCode,
        email,
        isSelfProvider: true,
        name: formattedName,
        age,
        bio: "",
        gender: "",
        phone: "",
        interests: "",
        service: "Audio (₹20/5m)",
        servicesList: ["Audio (₹20/5m)"],
        photoUrl: "",
        kycFileName: "Not uploaded",
        kycFileDataUrl: "",
        checkStatus: "Pending",
        isActive: false,
        note: "Newly synced from profile & provider form — verify details, photo & ID before approval."
      };
      applyFields(newProv, true);
      window.adminProviders.push(newProv);
    }

    saveProviders();
    window.renderAdminProviderManagement();
  };

  function generateProviderPDF(prov, currentStatus, currentNote) {
    const win = window.open("", "_blank", "width=860,height=920");
    if (!win) {
      if (typeof window.toast === "function") {
        window.toast("Please allow pop-up to open PDF verification sheet.");
      }
      return;
    }

    const servicesText = Array.isArray(prov.servicesList) && prov.servicesList.length
      ? prov.servicesList.join(" | ")
      : prov.service;

    const photoHtml = prov.photoUrl
      ? `<img src="${prov.photoUrl}" alt="Provider Photo" style="width:150px;height:150px;object-fit:cover;border-radius:14px;border:2px solid #e11d48;">`
      : `<div style="width:150px;height:150px;border-radius:14px;background:#f3f4f6;display:flex;align-items:center;justify-content:center;color:#6b7280;font-size:13px;border:1px dashed #cbd5e1;">No Photo</div>`;

    const uidDisplay = isSeedDemoProvider(prov)
      ? "Not linked yet"
      : (prov.uid || getAuthAndGoogleIdentity().uid || "Not linked yet");

    const emailDisplay = isSeedDemoProvider(prov)
      ? (prov.email || "Not provided")
      : (prov.email || getAuthAndGoogleIdentity().email || "Not provided");

    win.document.write(`
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <title>Provider Verification - ${escapeProvText(prov.id)}</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 28px; color: #111827; background: #fff; }
          .head { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #e11d48; padding-bottom: 14px; margin-bottom: 22px; }
          .head h1 { margin: 0; font-size: 22px; color: #be123c; }
          .grid { display: grid; grid-template-columns: 165px 1fr; gap: 22px; margin-bottom: 22px; }
          .box { border: 1px solid #e5e7eb; border-radius: 12px; padding: 16px; margin-bottom: 18px; background: #fafafa; }
          .row { margin-bottom: 8px; font-size: 14px; }
          .print-btn { background: #e11d48; color: #fff; border: 0; padding: 10px 18px; border-radius: 8px; font-size: 14px; font-weight: bold; cursor: pointer; }
          .kyc-btn { background: #0f766e; color: #fff; border: 0; border-radius: 8px; padding: 9px 15px; font-size: 13px; font-weight: 700; cursor: pointer; text-decoration: none; display: inline-block; }
          @media print { .no-print { display: none; } }
        </style>
      </head>
      <body>
        <div class="head">
          <div>
            <h1>RED CHILLI — Provider Verification & Profile Report</h1>
            <div style="font-size:13px;color:#6b7280;margin-top:4px;">Provider ID: <strong>${escapeProvText(prov.id)}</strong> | Status: <strong>${escapeProvText(currentStatus)}</strong></div>
          </div>
          <button class="no-print print-btn" onclick="window.print()">Save / Print PDF</button>
        </div>

        <div class="grid">
          <div>${photoHtml}</div>
          <div class="box" style="margin-bottom:0;">
            <div class="row"><strong>Name:</strong> ${escapeProvText(prov.name)}</div>
            <div class="row"><strong>Age:</strong> ${escapeProvText(prov.age || "Not specified")}</div>
            <div class="row"><strong>Email:</strong> ${escapeProvText(emailDisplay)}</div>
            <div class="row"><strong>UID:</strong> ${escapeProvText(uidDisplay)}</div>
            <div class="row"><strong>Phone:</strong> ${escapeProvText(prov.phone || "Not provided")}</div>
            <div class="row"><strong>Gender:</strong> ${escapeProvText(prov.gender || "Not provided")}</div>
            <div class="row"><strong>Interests:</strong> ${escapeProvText(prov.interests || "Not provided")}</div>
            <div class="row"><strong>Services / Price:</strong> ${escapeProvText(servicesText)}</div>
          </div>
        </div>

        <div class="box">
          <div class="row" style="margin-bottom:0;"><strong>Bio / About:</strong> ${escapeProvText(prov.bio || "No bio provided.")}</div>
        </div>

        <div class="box">
          <strong>ID / KYC Document Verification</strong>
          <p style="margin:6px 0 10px;font-size:13px;color:#4b5563;">Uploaded File: <strong>${escapeProvText(prov.kycFileName || "Not uploaded")}</strong></p>
          <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
            <button type="button" id="openKycViewerBtn" class="kyc-btn">🔗 Open / Check Uploaded KYC File</button>
            <a id="downloadKycLink" class="kyc-btn" style="background:#1d4ed8;display:none;">⬇ Download KYC File</a>
          </div>
          <div id="kycInlinePreview" style="display:none;margin-top:12px;border-top:1px solid #e5e7eb;padding-top:12px;font-size:13px;color:#374151;"></div>
        </div>

        <div class="box">
          <strong>Admin Review Note</strong>
          <p style="margin:8px 0 0;font-size:14px;color:#1f2937;">${escapeProvText(currentNote || "No note recorded.")}</p>
        </div>

        <script>
          (function() {
            const btn = document.getElementById("openKycViewerBtn");
            const dl = document.getElementById("downloadKycLink");
            const box = document.getElementById("kycInlinePreview");
            const dataUrl = ${JSON.stringify(prov.kycFileDataUrl || "")};
            const fileName = ${JSON.stringify(prov.kycFileName || "Not uploaded")};

            let blobUrl = "";
            if (dataUrl && dataUrl.startsWith("data:")) {
              try {
                const parts = dataUrl.split(",");
                const mimeMatch = parts[0].match(/:(.*?);/);
                const mime = mimeMatch ? mimeMatch[1] : "application/octet-stream";
                const bstr = atob(parts[1] || "");
                const u8arr = new Uint8Array(bstr.length);
                for (let i = 0; i < bstr.length; i++) u8arr[i] = bstr.charCodeAt(i);
                const blob = new Blob([u8arr], { type: mime });
                blobUrl = URL.createObjectURL(blob);
                if (dl) {
                  dl.href = blobUrl;
                  dl.download = fileName || "kyc-document";
                  dl.style.display = "inline-block";
                }
              } catch (_) {}
            }

            if (!btn || !box) return;
            btn.addEventListener("click", function() {
              if (!blobUrl) {
                box.style.display = "block";
                box.innerHTML = "Uploaded File: <strong>" + fileName + "</strong> — No file binary attached in this session.";
                return;
              }
              window.open(blobUrl, "_blank", "noopener");
            });
          })();
        <\/script>
      </body>
      </html>
    `);
    win.document.close();
  }


  // --- PROVIDER STATUS EMAIL / NOTIFICATION HOOK ---//
  
  window.sendProviderModerationEmail = window.sendProviderModerationEmail || async function (payload) {
    console.log("[Provider Moderation Email Payload]", payload);
    return { queued: true, mode: "local-hook" };
  };

  function triggerProviderStatusEmail(prov, nextStatus, nextNote) {
    const emailTarget = String(prov?.email || "").trim();
    const subjectMap = {
      Verified: `Provider Approved — ${prov?.name || prov?.id} (${prov?.id})`,
      Suspended: `Provider Account Suspended — ${prov?.name || prov?.id} (${prov?.id})`,
      Pending: `Provider Verification Pending — ${prov?.name || prov?.id} (${prov?.id})`
    };

    const payload = {
      providerId: prov?.id || "",
      uid: prov?.uid || "",
      name: prov?.name || "",
      email: emailTarget,
      status: nextStatus,
      subject: subjectMap[nextStatus] || `Provider Update (${prov?.id})`,
      note: nextNote || "",
      timestamp: new Date().toISOString()
    };

    if (typeof window.sendProviderModerationEmail === "function") {
      Promise.resolve(window.sendProviderModerationEmail(payload)).catch((err) => {
        console.error("[Provider Email Hook Error]", err);
      });
    }

    return payload;
  }


  function openProviderReviewModal(prov, mode = "review") {
    document.getElementById("rcProviderManageOverlay")?.remove();

    const overlay = document.createElement("div");
    overlay.id = "rcProviderManageOverlay";
    overlay.style.cssText =
      "position:fixed;inset:0;background:rgba(0,0,0,0.6);display:flex;align-items:center;justify-content:center;z-index:99999;padding:12px;";

    const initialStatus = mode === "approve" ? "Verified" : (prov.checkStatus || "Pending");
    const photoThumb = prov.photoUrl
      ? `<img src="${prov.photoUrl}" alt="Photo" style="width:104px;height:104px;border-radius:16px;object-fit:cover;border:2px solid #e11d48;flex-shrink:0;">`
      : `<div style="width:104px;height:104px;border-radius:16px;background:#ffe4e6;color:#be123c;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:15px;flex-shrink:0;">No Photo</div>`;

    const identity = getAuthAndGoogleIdentity();
    const uidDisplay = isSeedDemoProvider(prov)
      ? "Not linked yet"
      : (prov.uid || identity.uid || "Not linked yet");

    const emailDisplay = isSeedDemoProvider(prov)
      ? (prov.email || "")
      : (prov.email || identity.email || "");

    const uidEmailText = emailDisplay
      ? `${uidDisplay} · ${emailDisplay}`
      : uidDisplay;

    overlay.innerHTML = `
      <div style="background:#fffdf9;color:#111827;width:100%;max-width:780px;max-height:92vh;overflow-y:auto;border-radius:20px;padding:26px;box-shadow:0 24px 60px rgba(0,0,0,0.35);border:1px solid #ece6dc;font-size:16px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:16px;">
          <div style="font-size:22px;font-weight:800;">
            ${mode === "approve" ? "Provider Approval & Profile Verification" : "Provider Management"}
          </div>
          <button type="button" id="rcProvPdfBtn" style="background:#1d4ed8;color:#fff;border:0;border-radius:10px;padding:10px 16px;font-size:14px;font-weight:700;cursor:pointer;">
            📄 PDF
          </button>
        </div>

        <div style="display:flex;gap:18px;align-items:flex-start;background:#f9f6f0;border:1px solid #e6dfd3;border-radius:16px;padding:18px;margin-bottom:18px;font-size:16px;line-height:1.65;">
          ${photoThumb}
          <div style="flex:1;min-width:0;">
            <div style="font-size:17px;"><strong>ID:</strong> ${escapeProvText(prov.id)} | <strong>Name:</strong> ${escapeProvText(prov.name)}</div>
            <div><strong>Service / Price:</strong> ${escapeProvText(prov.service)}</div>
            <div><strong>ID / KYC File:</strong> ${escapeProvText(prov.kycFileName || "Not uploaded")}</div>
            <div><strong>UID / Email:</strong> ${escapeProvText(uidEmailText)}</div>
            ${prov.phone ? `<div><strong>Phone:</strong> ${escapeProvText(prov.phone)}</div>` : ""}
            ${prov.interests ? `<div><strong>Interests:</strong> ${escapeProvText(prov.interests)}</div>` : ""}
            ${prov.bio ? `<div style="margin-top:6px;color:#374151;"><strong>Bio:</strong> ${escapeProvText(prov.bio)}</div>` : ""}
          </div>
        </div>

        <label style="display:block;font-size:15px;font-weight:700;margin-bottom:6px;">Verification / Status</label>
        <select id="rcProvStatusSelect" style="width:100%;padding:12px 14px;border:1px solid #cbd5e1;border-radius:10px;font-size:16px;margin-bottom:14px;background:#fff;">
          <option value="Verified" ${initialStatus === "Verified" ? "selected" : ""}>Verified (Approved & Active)</option>
          <option value="Pending" ${initialStatus === "Pending" ? "selected" : ""}>Pending (ID & Age Check)</option>
          <option value="Suspended" ${initialStatus === "Suspended" ? "selected" : ""}>Suspended (Hold / Issue)</option>
        </select>

        <label style="display:block;font-size:15px;font-weight:700;margin-bottom:6px;">Profile Issue / Verification Note</label>
        <textarea id="rcProvNoteInput" rows="4" placeholder="Write verification checks, photo/ID status, or any issue..." style="width:100%;padding:12px 14px;border:1px solid #cbd5e1;border-radius:10px;font-size:16px;line-height:1.45;resize:vertical;margin-bottom:18px;background:#fff;">${escapeProvText(prov.note || "")}</textarea>

        <div style="display:flex;justify-content:flex-end;gap:12px;flex-wrap:wrap;">
          <button type="button" id="rcProvCancelBtn" class="btn-light" style="padding:11px 20px;font-size:15px;">Cancel</button>
          <button type="button" id="rcProvSaveBtn" class="btn-red" style="padding:11px 22px;font-size:15px;">
            ${mode === "approve" ? "Confirm & Save" : "OK"}
          </button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    const closeModal = () => overlay.remove();

    overlay.querySelector("#rcProvCancelBtn")?.addEventListener("click", closeModal);
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) closeModal();
    });

    overlay.querySelector("#rcProvPdfBtn")?.addEventListener("click", () => {
      const st = overlay.querySelector("#rcProvStatusSelect")?.value || prov.checkStatus;
      const nt = (overlay.querySelector("#rcProvNoteInput")?.value || "").trim();
      generateProviderPDF(prov, st, nt);
    });

    overlay.querySelector("#rcProvSaveBtn")?.addEventListener("click", () => {
      const nextStatus = overlay.querySelector("#rcProvStatusSelect")?.value || "Pending";
      const nextNote = (overlay.querySelector("#rcProvNoteInput")?.value || "").trim();

      prov.checkStatus = nextStatus;
      prov.isActive = nextStatus === "Verified";
      prov.note = nextNote;

      saveProviders();
      
      const mailInfo = triggerProviderStatusEmail(prov, nextStatus, nextNote);
if (typeof window.toast === "function") {
  window.toast(
    mailInfo.email
      ? `${prov.name} (${prov.id}) → ${nextStatus} · Mail hook ready for ${mailInfo.email}`
      : `${prov.name} (${prov.id}) → ${nextStatus} (No email linked)`
  );
}

      closeModal();
      window.renderAdminProviderManagement();

      
    });
  }

  function renderProviderBadge(status) {
    if (status === "Verified") {
      return `<span class="badge">Verified</span>`;
    }
    if (status === "Suspended") {
      return `<span class="badge pending" style="background:#ffe8ec;color:#bd1239">Suspended</span>`;
    }
    return `<span class="badge pending">Pending</span>`;
  }

  function renderProviderAction(prov) {
    if (prov.checkStatus === "Pending") {
      return `<button type="button" class="btn-primary admin-prov-approve" data-pid="${escapeProvText(prov.id)}">Approve</button>`;
    }
    return `<button type="button" class="btn-light admin-prov-manage" data-pid="${escapeProvText(prov.id)}">Manage</button>`;
  }

  window.approveAdminProvider = function (providerId) {
    const prov = window.adminProviders.find((p) => p.id === providerId);
    if (!prov) return;
    openProviderReviewModal(prov, "approve");
  };

  window.manageAdminProvider = function (providerId) {
    const prov = window.adminProviders.find((p) => p.id === providerId);
    if (!prov) return;
    openProviderReviewModal(prov, "manage");
  };

  window.renderAdminProviderManagement = function () {
    const tbody = getStrictProviderTbody();
    if (!tbody || tbody.id === "adminUsersTbody") return;

    tbody.innerHTML = window.adminProviders.map((p) => `
      <tr>
        <td style="font-size:15px;">${escapeProvText(p.id)}</td>
        <td style="font-size:15px;">${escapeProvText(p.name)}</td>
        <td style="font-size:15px;">${escapeProvText(p.service)}</td>
        <td>${renderProviderBadge(p.checkStatus)}</td>
        <td>${renderProviderAction(p)}</td>
      </tr>
    `).join("");

    tbody.querySelectorAll(".admin-prov-approve").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        window.approveAdminProvider(btn.dataset.pid);
      });
    });

    tbody.querySelectorAll(".admin-prov-manage").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        window.manageAdminProvider(btn.dataset.pid);
      });
    });

    if (typeof window.applyProviderSearchHighlight === "function") {
      window.applyProviderSearchHighlight();
    }
  };

  if (typeof window.firebase !== "undefined" && typeof window.firebase.auth === "function") {
    try {
      window.firebase.auth().onAuthStateChanged((user) => {
        if (!user) return;
        window.firebaseAuthUser = user;
        window.currentFirebaseUser = user;
        window.syncProfileToAdminProviders({
          ...(window.rcCurrentUser || {}),
          firebaseUid: user.uid,
          email: user.email || window.rcCurrentUser?.email || ""
        });
      });
    } catch (_) {}
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      window.renderAdminProviderManagement();
      setTimeout(() => window.syncProfileToAdminProviders(window.rcCurrentUser), 250);
    });
  } else {
    window.renderAdminProviderManagement();
    setTimeout(() => window.syncProfileToAdminProviders(window.rcCurrentUser), 250);
  }
})();




// [C. COINS & PAYMENT MANAGEMENT — COIN PACKS & EDIT PRICE MODAL]
(() => {
  "use strict";

  const COIN_PACKS_KEY = "rc_admin_coin_packs_v1";

  const defaultCoinPacks = [
    { id: "PKG-1", name: "Starter Pack", coins: 100, price: 29, status: "Active" },
    { id: "PKG-2", name: "Hot Pack", coins: 250, price: 59, status: "Active" },
    { id: "PKG-3", name: "Big Spark", coins: 500, price: 99, status: "Active" }
  ];

  function loadCoinPacks() {
    try {
      const saved = JSON.parse(localStorage.getItem(COIN_PACKS_KEY) || "null");
      if (Array.isArray(saved) && saved.length) return saved;
    } catch (_) {}
    return defaultCoinPacks.map((p) => ({ ...p }));
  }

  function saveCoinPacks(list) {
    try {
      localStorage.setItem(COIN_PACKS_KEY, JSON.stringify(list));
    } catch (_) {}
  }

  window.rcCoinPacks = loadCoinPacks();

  function esc(val) {
    return String(val ?? "").replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    }[ch]));
  }

  function getCoinsTbody() {
    const headings = Array.from(document.querySelectorAll("h1, h2, h3, h4, div, p, span, strong"));
    const sec = headings.find((el) =>
      /^\s*c\.\s*coins\s*&\s*payment\s*management\b/i.test((el.textContent || "").trim())
    );
    if (!sec) return null;

    let box = sec.parentElement;
    for (let i = 0; i < 4 && box; i++) {
      const tb = box.querySelector("table tbody");
      if (tb) {
        tb.id = "adminCoinPacksTbody";
        return tb;
      }
      box = box.parentElement;
    }
    return null;
  }

  function openCoinPackEditModal(pack) {
    document.getElementById("rcCoinPackEditOverlay")?.remove();

    const overlay = document.createElement("div");
    overlay.id = "rcCoinPackEditOverlay";
    overlay.style.cssText =
      "position:fixed;inset:0;background:rgba(0,0,0,0.65);display:flex;align-items:center;justify-content:center;z-index:99999;padding:48px 12px;box-sizing:border-box;";

    overlay.innerHTML = `
      <div style="background:#ffffff;color:#111827;width:100%;max-width:640px;height:auto;max-height:84vh;overflow-y:auto;border-radius:20px;padding:22px 18px;box-sizing:border-box;box-shadow:0 24px 60px rgba(0,0,0,0.4);font-weight:700;">
        <div style="font-size:23px;font-weight:900;margin-bottom:18px;line-height:1.3;color:#111827;">
          Edit Coin Pack — ${esc(pack.name)}
        </div>

        <label style="display:block;font-size:16px;font-weight:800;margin-bottom:7px;color:#111827;">Pack Name</label>
        <input id="rcPackNameInput" type="text" value="${esc(pack.name)}" style="width:100%;box-sizing:border-box;padding:13px 15px;border:1.5px solid #cbd5e1;border-radius:12px;font-size:18px;font-weight:700;margin-bottom:15px;color:#111827;">

        <label style="display:block;font-size:16px;font-weight:800;margin-bottom:7px;color:#111827;">Coins</label>
        <input id="rcPackCoinsInput" type="number" min="1" value="${esc(pack.coins)}" style="width:100%;box-sizing:border-box;padding:13px 15px;border:1.5px solid #cbd5e1;border-radius:12px;font-size:18px;font-weight:700;margin-bottom:15px;color:#111827;">

        <label style="display:block;font-size:16px;font-weight:800;margin-bottom:7px;color:#111827;">Price (₹)</label>
        <input id="rcPackPriceInput" type="number" min="1" value="${esc(pack.price)}" style="width:100%;box-sizing:border-box;padding:13px 15px;border:1.5px solid #cbd5e1;border-radius:12px;font-size:18px;font-weight:700;margin-bottom:15px;color:#111827;">

        <label style="display:block;font-size:16px;font-weight:800;margin-bottom:7px;color:#111827;">Status (Active = Live, Inactive = On Hold)</label>
        <select id="rcPackStatusSelect" style="width:100%;box-sizing:border-box;padding:13px 15px;border:1.5px solid #cbd5e1;border-radius:12px;font-size:18px;font-weight:800;margin-bottom:20px;background:#fff;color:#111827;">
          <option value="Active" ${pack.status === "Active" ? "selected" : ""}>Active</option>
          <option value="Inactive" ${pack.status === "Inactive" ? "selected" : ""}>Inactive</option>
        </select>

        <div style="display:flex;justify-content:flex-end;gap:12px;padding-top:4px;">
          <button type="button" id="rcPackCancelBtn" class="btn-light" style="flex:1;padding:13px 16px;font-size:17px;font-weight:800;border-radius:12px;">Cancel</button>
          <button type="button" id="rcPackSaveBtn" class="btn-red" style="flex:1.3;padding:13px 18px;font-size:17px;font-weight:800;border-radius:12px;">Save Pack</button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    const close = () => overlay.remove();
    overlay.querySelector("#rcPackCancelBtn")?.addEventListener("click", close);
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) close();
    });

    overlay.querySelector("#rcPackSaveBtn")?.addEventListener("click", () => {
      const nextName = (overlay.querySelector("#rcPackNameInput")?.value || "").trim() || pack.name;
      const nextCoins = Math.max(1, Number(overlay.querySelector("#rcPackCoinsInput")?.value || pack.coins));
      const nextPrice = Math.max(1, Number(overlay.querySelector("#rcPackPriceInput")?.value || pack.price));
      const nextStatus = overlay.querySelector("#rcPackStatusSelect")?.value || "Active";

      pack.name = nextName;
      pack.coins = nextCoins;
      pack.price = nextPrice;
      pack.status = nextStatus;

      saveCoinPacks(window.rcCoinPacks);
      close();
      window.renderAdminCoinPacks();

      if (typeof window.toast === "function") {
        window.toast(`${pack.name}: ${pack.coins} Coins for ₹${pack.price} (${pack.status})`);
      }
    });
  }

  window.renderAdminCoinPacks = function () {
    const tbody = getCoinsTbody();
    if (!tbody) return;

    tbody.innerHTML = window.rcCoinPacks.map((p) => {
      const badgeClass = p.status === "Active" ? "badge" : "badge pending";
      return `
        <tr>
          <td style="font-weight:700;">${esc(p.name)}</td>
          <td style="font-weight:700;">${esc(p.coins)} Coins</td>
          <td style="font-weight:700;">₹${esc(p.price)}</td>
          <td><span class="${badgeClass}" style="font-weight:800;">${esc(p.status)}</span></td>
          <td>
            <button type="button" class="btn-light rc-edit-coin-pack" data-pid="${esc(p.id)}" style="font-weight:800;">Edit Price</button>
          </td>
        </tr>
      `;
    }).join("");

    tbody.querySelectorAll(".rc-edit-coin-pack").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        const found = window.rcCoinPacks.find((item) => item.id === btn.dataset.pid);
        if (found) openCoinPackEditModal(found);
      });
    });
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", window.renderAdminCoinPacks);
  } else {
    window.renderAdminCoinPacks();
  }
})();





(() => {
  "use strict";
// [RED CHILLI — ADMIN COIN PACKS TO #view-coins SYNC]

  const PACKS_KEY = "rc_admin_coin_packs_v1";

  function readAdminPacks() {
    if (Array.isArray(window.rcCoinPacks) && window.rcCoinPacks.length) {
      return window.rcCoinPacks;
    }
    try {
      const raw = localStorage.getItem(PACKS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function resolvePackForCard(cardEl, index, packs) {
    // 1. पहले से bound pack id हो तो उसी से पकड़ें (नाम बदलने पर भी टूटता नहीं)
    const boundId = cardEl.dataset.rcPackId;
    if (boundId) {
      const byId = packs.find((p) => String(p.id) === String(boundId));
      if (byId) return byId;
    }

    const titleEl = cardEl.querySelector("h3");
    const coinsEl = cardEl.querySelector(".coins");
    const cardTitle = (titleEl?.textContent || "")
      .toLowerCase()
      .replace(/\bpack\b/gi, "")
      .trim();
    const cardCoinsMatch = (coinsEl?.textContent || cardEl.textContent || "").match(
      /(\d+)\s*coins?/i
    );
    const cardCoins = cardCoinsMatch ? cardCoinsMatch[1] : "";

    // 2. नाम से मैच करें
    if (cardTitle) {
      const byName = packs.find((p) => {
        const pName = String(p.name || "")
          .toLowerCase()
          .replace(/\bpack\b/gi, "")
          .trim();
        return pName && (pName.includes(cardTitle) || cardTitle.includes(pName));
      });
      if (byName) return byName;
    }

    // 3. कॉइन्स की संख्या से मैच करें
    if (cardCoins) {
      const byCoins = packs.find((p) => String(p.coins || "").trim() === cardCoins);
      if (byCoins) return byCoins;
    }

    // 4. क्रम (0, 1, 2) के हिसाब से fallback
    return packs[index] || null;
  }

  function syncChilliCoinsPacks() {
    const packs = readAdminPacks();
    if (!packs.length) return;

    const packCards = Array.from(document.querySelectorAll("#view-coins .packages .package"));
    packCards.forEach((card, index) => {
      const pack = resolvePackForCard(card, index, packs);
      if (!pack) return;

      // एक बार ID लॉक कर दें ताकि नाम बदलने पर भी सही पैक जुड़ा रहे
      card.dataset.rcPackId = String(pack.id);

      const cleanDisplayName = String(pack.name || "")
        .replace(/\s*\bpack\b\s*$/i, "")
        .trim() || String(pack.name || "");
      const coinsNum = Math.max(1, Number(pack.coins) || 1);
      const priceNum = Math.max(1, Number(pack.price) || 1);
      const isInactive = String(pack.status || "Active").toLowerCase() === "inactive";

      // हेडिंग नाम (Starter / Hot Pack / Big Spark या बदला हुआ नाम) सिंक करें
      const titleEl = card.querySelector("h3");
      if (titleEl && titleEl.textContent.trim() !== cleanDisplayName) {
        titleEl.textContent = cleanDisplayName;
      }

      // कॉइन्स काउंट सिंक करें
      const coinsEl = card.querySelector(".coins");
      if (coinsEl) {
        const spanEl = coinsEl.querySelector("span");
        if (spanEl) {
          if (coinsEl.firstChild && coinsEl.firstChild.nodeType === Node.TEXT_NODE) {
            coinsEl.firstChild.nodeValue = `${coinsNum} coins `;
          }
        } else {
          coinsEl.textContent = `${coinsNum} coins`;
        }
      }

      // दाम व स्टेटस सिंक करें
      const priceEl = card.querySelector("p");
      if (priceEl) {
        priceEl.textContent = `₹${priceNum} · ${isInactive ? "Inactive" : "Active"}`;
      }

      // बटन व Inactive लॉक सिंक करें
      const btn = card.querySelector("button.buy-coins, button");
      if (btn) {
        btn.dataset.coins = String(coinsNum);
        if (!btn.dataset.defaultLabel) {
          btn.dataset.defaultLabel = (btn.textContent || "Preview pack").trim();
        }

        if (isInactive) {
          btn.disabled = true;
          btn.style.opacity = "0.55";
          btn.style.cursor = "not-allowed";
          btn.textContent = "Inactive";
          card.style.opacity = "0.7";
        } else {
          btn.disabled = false;
          btn.style.opacity = "";
          btn.style.cursor = "";
          btn.textContent = btn.dataset.defaultLabel;
          card.style.opacity = "";
        }
      }
    });
  }

  window.syncChilliCoinsPacks = syncChilliCoinsPacks;

  const prevRender = window.renderAdminCoinPacks;
  if (typeof prevRender === "function" && !prevRender._rcCoinsViewHooked) {
    const wrapped = function (...args) {
      const out = prevRender.apply(this, args);
      syncChilliCoinsPacks();
      return out;
    };
    wrapped._rcCoinsViewHooked = true;
    window.renderAdminCoinPacks = wrapped;
  }

  document.addEventListener("click", (e) => {
    const trigger = e.target.closest('[data-view="coins"], [data-go="coins"]');
    if (trigger) {
      setTimeout(syncChilliCoinsPacks, 60);
    }
  });

  window.addEventListener("storage", (e) => {
    if (e.key === PACKS_KEY) syncChilliCoinsPacks();
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(syncChilliCoinsPacks, 120));
  } else {
    setTimeout(syncChilliCoinsPacks, 120);
  }
})();






(() => {
  "use strict";
// [PREMIUM PLANS CARD + SYNC + INACTIVE LOCK + PERKS STUDIO LABEL — FULL SELF-CONTAINED MODULE]

  const PLANS_KEY = "rc_admin_premium_plans_v1";
  const DEFAULT_PAID_PLANS = [
    { id: "PLAN-GOLD", name: "GOLD", billing: "/ month*", price: 299, status: "Active" },
    { id: "PLAN-VIP", name: "VIP", billing: "/ month*", price: 599, status: "Active" }
  ];

  function esc(v) {
    return String(v ?? "").replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    }[ch]));
  }

  function loadPlans() {
    try {
      const raw = JSON.parse(localStorage.getItem(PLANS_KEY) || "null");
      if (Array.isArray(raw) && raw.length) {
        const filtered = raw.filter((p) => String(p.name || "").trim().toUpperCase() !== "FREE");
        if (filtered.length) return filtered;
      }
    } catch (_) {}
    return DEFAULT_PAID_PLANS.map((p) => ({ ...p }));
  }

  function savePlans(list) {
    try {
      localStorage.setItem(PLANS_KEY, JSON.stringify(list));
    } catch (_) {}
  }

  if (!Array.isArray(window.rcPremiumPlans) || !window.rcPremiumPlans.length) {
    window.rcPremiumPlans = loadPlans();
  }

  function findCoinsPanel() {
    const els = Array.from(
      document.querySelectorAll("#view-admin h1, #view-admin h2, #view-admin h3, #view-admin h4, #view-admin div, #view-admin p, #view-admin span, #view-admin strong")
    );
    const hit = els.find((el) => /^\s*c\.\s*coins\s*&\s*payment\s*management\b/i.test((el.textContent || "").trim()));
    if (!hit) return null;

    let cur = hit;
    while (cur && cur.id !== "view-admin") {
      if (cur.classList && cur.classList.contains("panel")) return cur;
      cur = cur.parentElement;
    }
    return hit.parentElement;
  }

  function ensureSeparatePlansCard() {
    const existing = document.getElementById("rcPremiumPlansPanel");
    if (existing) return existing;

    const coinsPanel = findCoinsPanel();
    if (!coinsPanel || !coinsPanel.parentElement) return null;

    const card = document.createElement("div");
    card.id = "rcPremiumPlansPanel";
    card.className = "panel";
    card.style.cssText = "margin-top:18px;clear:both;";
    card.innerHTML = `
      <div class="panel-head">
        <h2 style="font-weight:900;">Premium Club Plans Management</h2>
        <span class="subtle" style="font-weight:700;">Paid Plans Only (Free Excluded)</span>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th style="font-weight:800;">Plan Heading</th>
              <th style="font-weight:800;">Billing</th>
              <th style="font-weight:800;">Price</th>
              <th style="font-weight:800;">Status</th>
              <th style="font-weight:800;">Action</th>
            </tr>
          </thead>
          <tbody id="rcPremiumPlansTbody"></tbody>
        </table>
      </div>
    `;
    coinsPanel.insertAdjacentElement("afterend", card);
    return card;
  }

  function openEditModal(plan) {
    document.getElementById("rcPlanEditModal")?.remove();

    const overlay = document.createElement("div");
    overlay.id = "rcPlanEditModal";
    overlay.style.cssText =
      "position:fixed;inset:0;background:rgba(0,0,0,0.65);display:flex;align-items:center;justify-content:center;z-index:99999;padding:44px 12px;box-sizing:border-box;";

    overlay.innerHTML = `
      <div style="background:#ffffff;color:#111827;width:100%;max-width:640px;height:auto;max-height:86vh;overflow-y:auto;border-radius:20px;padding:22px 18px;box-sizing:border-box;box-shadow:0 24px 60px rgba(0,0,0,0.4);font-weight:700;">
        <div style="font-size:22px;font-weight:900;margin-bottom:16px;color:#111827;">
          Edit Plan — ${esc(plan.name)}
        </div>

        <label style="display:block;font-size:15px;font-weight:800;margin-bottom:6px;color:#111827;">Plan Heading</label>
        <input id="rcEditPlanTitle" type="text" value="${esc(plan.name)}" style="width:100%;box-sizing:border-box;padding:12px 14px;border:1.5px solid #cbd5e1;border-radius:12px;font-size:17px;font-weight:800;margin-bottom:14px;color:#111827;">

        <label style="display:block;font-size:15px;font-weight:800;margin-bottom:6px;color:#111827;">Price (₹)</label>
        <input id="rcEditPlanPrice" type="number" min="1" value="${esc(plan.price)}" style="width:100%;box-sizing:border-box;padding:12px 14px;border:1.5px solid #cbd5e1;border-radius:12px;font-size:17px;font-weight:800;margin-bottom:14px;color:#111827;">

        <label style="display:block;font-size:15px;font-weight:800;margin-bottom:6px;color:#111827;">Status</label>
        <select id="rcEditPlanStatus" style="width:100%;box-sizing:border-box;padding:12px 14px;border:1.5px solid #cbd5e1;border-radius:12px;font-size:17px;font-weight:800;margin-bottom:18px;background:#fff;color:#111827;">
          <option value="Active" ${plan.status === "Active" ? "selected" : ""}>Active</option>
          <option value="Inactive" ${plan.status === "Inactive" ? "selected" : ""}>Inactive</option>
        </select>

        <div style="display:flex;gap:12px;justify-content:flex-end;">
          <button type="button" id="rcEditPlanCancel" class="btn-light" style="flex:1;padding:12px 14px;font-size:16px;font-weight:800;border-radius:12px;">Cancel</button>
          <button type="button" id="rcPlanSaveBtn" class="btn-red" style="flex:1.3;padding:12px 16px;font-size:16px;font-weight:800;border-radius:12px;">Save Plan</button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    const close = () => overlay.remove();
    overlay.querySelector("#rcEditPlanCancel")?.addEventListener("click", close);
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) close();
    });

    overlay.querySelector("#rcPlanSaveBtn")?.addEventListener("click", () => {
      const nextTitle = (overlay.querySelector("#rcEditPlanTitle")?.value || "").trim() || plan.name;
      if (nextTitle.toUpperCase() === "FREE") return;

      const nextPrice = Math.max(1, Number(overlay.querySelector("#rcEditPlanPrice")?.value || plan.price));
      const nextStatus = overlay.querySelector("#rcEditPlanStatus")?.value || "Active";

      plan.name = nextTitle;
      plan.price = nextPrice;
      plan.status = nextStatus;

      savePlans(window.rcPremiumPlans);
      close();
      fullSyncAll();

      if (typeof window.toast === "function") {
        window.toast(`${plan.name} updated: ₹${plan.price} (${plan.status})`);
      }
    });
  }

  function renderAdminPlansTable() {
    const panel = ensureSeparatePlansCard();
    if (!panel) return;

    const tbody = panel.querySelector("#rcPremiumPlansTbody");
    if (!tbody) return;

    tbody.innerHTML = window.rcPremiumPlans.map((p) => {
      const badgeClass = p.status === "Active" ? "badge" : "badge pending";
      return `
        <tr>
          <td style="font-weight:800;">${esc(p.name)}</td>
          <td style="font-weight:700;">${esc(p.billing || "/ month*")}</td>
          <td style="font-weight:800;">₹${esc(p.price)}</td>
          <td><span class="${badgeClass}" style="font-weight:800;">${esc(p.status)}</span></td>
          <td>
            <button type="button" class="btn-light rc-open-plan-edit" data-pid="${esc(p.id)}" style="font-weight:800;">Edit</button>
          </td>
        </tr>
      `;
    }).join("");

    tbody.querySelectorAll(".rc-open-plan-edit").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        const found = window.rcPremiumPlans.find((item) => item.id === btn.dataset.pid);
        if (found) openEditModal(found);
      });
    });
  }

  function syncPremiumCards() {
    const plans = window.rcPremiumPlans || [];
    if (!plans.length) return;

    const allCards = Array.from(document.querySelectorAll("#view-premium .packages .package"));
    const paidCards = allCards.filter((c) => {
      const h3 = (c.querySelector("h3")?.textContent || "").trim().toUpperCase();
      return h3 !== "FREE";
    });

    paidCards.forEach((card, idx) => {
      const boundId = card.dataset.rcPlanId;
      let plan = boundId ? plans.find((p) => String(p.id) === String(boundId)) : null;

      if (!plan) {
        const curH3 = (card.querySelector("h3")?.textContent || "").trim().toLowerCase();
        plan =
          plans.find((p) => String(p.name || "").trim().toLowerCase() === curH3) ||
          plans[idx] ||
          null;
      }
      if (!plan) return;

      card.dataset.rcPlanId = String(plan.id);
      const nextTitle = String(plan.name || "").trim();
      const nextPrice = Number(plan.price);
      const isInactive = String(plan.status || "Active").toLowerCase() === "inactive";

      // 1. टाइटल सिंक
      const h3 = card.querySelector("h3");
      if (h3 && nextTitle && h3.textContent.trim() !== nextTitle) {
        h3.textContent = nextTitle;
      }

      // 2. दाम सिंक (billing span सुरक्षित)
      const coinsEl = card.querySelector(".coins");
      if (coinsEl && Number.isFinite(nextPrice) && nextPrice > 0) {
        const span = coinsEl.querySelector("span");
        if (span) {
          const billingTxt = span.textContent || " / month*";
          coinsEl.innerHTML = `₹${nextPrice} <span style="font-size:11px;color:#777;">${esc(billingTxt.trim())}</span>`;
        } else {
          coinsEl.textContent = `₹${nextPrice}`;
        }
      }

      // 3. बटन लेबल + Active / Inactive स्टेटस सिंक (पुराने बटन कलर/क्लास बिना छेड़े)
      const btn = card.querySelector("button.plan-demo, button");
      if (btn && nextTitle) {
        const activeLabel = `Preview ${nextTitle}`;
        btn.dataset.rcActiveLabel = activeLabel;
        btn.dataset.rcPlanStatus = isInactive ? "Inactive" : "Active";

        if (isInactive) {
          btn.disabled = true;
          btn.style.opacity = "0.55";
          btn.style.cursor = "not-allowed";
          btn.textContent = "Inactive";
          card.style.opacity = "0.68";
        } else {
          btn.disabled = false;
          btn.style.opacity = "";
          btn.style.cursor = "";
          const curLbl = (btn.textContent || "").trim();
          if (curLbl === "Inactive" || /^preview\s+/i.test(curLbl) || btn.dataset.rcLabelSynced === "1") {
            btn.textContent = activeLabel;
            btn.dataset.rcLabelSynced = "1";
          }
          card.style.opacity = "";
        }
      }
    });
  }

  function syncPerksStudioLabel() {
    const view = document.getElementById("view-premium");
    if (!view) return;

    const cards = Array.from(view.querySelectorAll(".packages .package"));
    const selectedCard =
      cards.find((c) => c.classList.contains("active") || c.classList.contains("selected")) ||
      cards.find((c) => {
        const b = c.querySelector("button");
        return b && (b.classList.contains("btn-red") || b.classList.contains("active"));
      }) ||
      null;

    if (!selectedCard) return;
    const activeTitle = (selectedCard.querySelector("h3")?.textContent || "").trim();
    if (!activeTitle) return;

    const studio = view.querySelector(".perks-studio, [id*='perk'], [class*='perk']") || view;
    Array.from(studio.querySelectorAll("span, small, div, p, strong, b")).forEach((el) => {
      if (el.children.length > 0) return;
      const txt = (el.textContent || "").trim();
      if (/^plan\s*:/i.test(txt)) {
        el.textContent = `Plan: ${activeTitle}`;
      }
    });
  }

  function fullSyncAll() {
    renderAdminPlansTable();
    syncPremiumCards();
    syncPerksStudioLabel();
  }

  window.renderAdminPremiumPlans = renderAdminPlansTable;
  window.syncPaidPlansToPremiumView = syncPremiumCards;
  window.syncPerksStudioPlanLabel = syncPerksStudioLabel;

  // Inactive प्लान पर क्लिक ब्लॉक करें, Active पर पुराना लॉजिक चलने दें
  document.addEventListener(
    "click",
    (e) => {
      const btn = e.target.closest("#view-premium .packages .package button");
      if (!btn) return;
      if (btn.disabled || btn.dataset.rcPlanStatus === "Inactive") {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (typeof window.toast === "function") {
          window.toast("This plan is currently Inactive.");
        }
      }
    },
    true
  );

  document.addEventListener("click", (e) => {
    if (e.target.closest("#view-premium .packages .package button, [data-view='premium'], [data-go='premium'], [data-view='admin'], [data-go='admin']")) {
      setTimeout(fullSyncAll, 70);
    }
  });

  window.addEventListener("storage", (e) => {
    if (e.key === PLANS_KEY) {
      window.rcPremiumPlans = loadPlans();
      fullSyncAll();
    }
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(fullSyncAll, 150));
  } else {
    setTimeout(fullSyncAll, 150);
  }
})();














(() => {
  "use strict";
// [UNIFIED PROVIDER WALLET + TRANSACTION HISTORY + ADMIN D. EARNINGS & WITHDRAWALS SYNC]
// [CLEAN PAYOUT SYNC V5 MERGED: NO HISTORY + FIXED COMMISSION (1%-90%, DEFAULT 20%) + PAY NOW INFO MODAL + PAID INFO BTN + BIG POPUPS + FIREBASE HOOKS]

  const WDR_KEY = "rc_payout_withdrawals_v5";
  const WALLET_KEY = "rc_payout_wallet_v5";
  const COMM_KEY = "rc_payout_commission_v5";
  const BASE_PENDING_EXTRA = 10900; // ₹12,400 - ₹1,500 (WDR-901)
  const FIXED_GROSS = 1450;
  const DEFAULT_COMM_PCT = 20;

  let lastSubmitAt = 0;
  let confirmTargetId = null;

  function esc(s) {
    return String(s ?? "").replace(/[&<>"']/g, (m) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    }[m]));
  }

  function fmtINR(n) {
    return "₹" + Math.max(0, Math.round(Number(n) || 0)).toLocaleString("en-IN");
  }

  function nowDateStr() {
    return new Date().toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric"
    });
  }

  // आगे Firebase Auth / User ID आने पर यूज़र के हिसाब से अलग रखने के लिए हेल्पर
  function getCurrentUserId() {
    if (window.RC_CURRENT_USER && window.RC_CURRENT_USER.uid) {
      return String(window.RC_CURRENT_USER.uid);
    }
    return "local_demo_provider";
  }

  function getCommPct() {
    try {
      const raw = localStorage.getItem(COMM_KEY);
      if (raw === null || raw.trim() === "") return DEFAULT_COMM_PCT;
      const v = Number(raw);
      if (Number.isFinite(v) && v >= 1 && v <= 90) return v;
    } catch (_) {}
    return DEFAULT_COMM_PCT;
  }

  function setCommPct(pct) {
    const num = Number(pct);
    const clean = Number.isFinite(num) && num >= 1 && num <= 90 ? num : DEFAULT_COMM_PCT;
    try {
      localStorage.setItem(COMM_KEY, String(clean));
    } catch (_) {}

    if (window.RC_FIREBASE_DB && typeof window.RC_FIREBASE_DB.collection === "function") {
      window.RC_FIREBASE_DB.collection("platform_settings")
        .doc("commission")
        .set({ commissionPercent: clean, updatedAt: Date.now() }, { merge: true })
        .catch(() => {});
    }
    return clean;
  }

  function getWithdrawals() {
    try {
      const data = JSON.parse(localStorage.getItem(WDR_KEY) || "null");
      if (Array.isArray(data) && data.length) return data;
    } catch (_) {}
    return [
      {
        id: "WDR-901",
        provider: "Priya Sharma",
        method: "UPI",
        amount: 1500,
        status: "Pending",
        date: "28 Oct 2026",
        fromProvider: false,
        userId: "seed_user"
      }
    ];
  }

  function setWithdrawals(list) {
    window.rcWithdrawals = list;
    try {
      localStorage.setItem(WDR_KEY, JSON.stringify(list));
    } catch (_) {}

    if (window.RC_FIREBASE_DB && typeof window.RC_FIREBASE_DB.collection === "function") {
      list.forEach((item) => {
        if (!item || !item.id) return;
        window.RC_FIREBASE_DB.collection("withdrawals")
          .doc(String(item.id))
          .set(item, { merge: true })
          .catch(() => {});
      });
    }
  }

  function getWallet() {
    try {
      const w = JSON.parse(localStorage.getItem(WALLET_KEY) || "null");
      if (w && typeof w === "object") {
        return {
          userId: w.userId || getCurrentUserId(),
          providerName: w.providerName || "Pradip gupta",
          withdrawnTotal: Math.max(0, Number(w.withdrawnTotal) || 0),
          pendingTotal: Math.max(0, Number(w.pendingTotal) || 0)
        };
      }
    } catch (_) {}
    return {
      userId: getCurrentUserId(),
      providerName: "Pradip gupta",
      withdrawnTotal: 0,
      pendingTotal: 0
    };
  }

  function setWallet(w) {
    const payload = {
      userId: w.userId || getCurrentUserId(),
      providerName: w.providerName || "Pradip gupta",
      withdrawnTotal: Math.max(0, Number(w.withdrawnTotal) || 0),
      pendingTotal: Math.max(0, Number(w.pendingTotal) || 0)
    };
    try {
      localStorage.setItem(WALLET_KEY, JSON.stringify(payload));
    } catch (_) {}

    if (window.RC_FIREBASE_DB && typeof window.RC_FIREBASE_DB.collection === "function") {
      window.RC_FIREBASE_DB.collection("provider_wallets")
        .doc(payload.userId)
        .set(payload, { merge: true })
        .catch(() => {});
    }
  }

  function calcAmounts() {
    const pct = getCommPct();
    const w = getWallet();
    const fee = Math.round((FIXED_GROSS * pct) / 100);
    const net = Math.max(0, FIXED_GROSS - fee);
    const available = Math.max(0, net - w.withdrawnTotal - w.pendingTotal);
    return { pct, fee, net, available, withdrawnTotal: w.withdrawnTotal };
  }

  // जहाँ-जहाँ Platform Fee / Cut / Commission मिले (20%* सहित), वहाँ ऑटो-सिंक
  function syncPlatformFeeText(pct, fee) {
    const els = Array.from(document.body.querySelectorAll("div, p, span, small, strong, b, label, td"));
    els.forEach((el) => {
      if (el.closest("#rcConfirmInfoModal, #rcCommModal")) return;
      if (el.children.length > 0) return;
      const t = (el.textContent || "").trim();
      if (!t) return;

      if (/platform\s*(fee|commission)\s*\(\s*\d+(?:\.\d+)?\s*%\s*\)/i.test(t)) {
        el.textContent = t.replace(/\(\s*\d+(?:\.\d+)?\s*%\s*\)/i, `(${pct}%)`);
        return;
      }
      if (/\d+(?:\.\d+)?\s*%\s*platform\s*(cut|fee|commission)/i.test(t)) {
        el.textContent = t.replace(
          /(\d+(?:\.\d+)?)\s*%\s*(platform\s*(?:cut|fee|commission))/i,
          `${pct}% $2`
        );
        return;
      }
      if (/^\d+(?:\.\d+)?\s*%\s*\*?$/.test(t)) {
        const pt = (el.parentElement?.textContent || "").toLowerCase();
        if (pt.includes("platform")) {
          const hasStar = t.includes("*");
          el.textContent = hasStar ? `${pct}%*` : `${pct}%`;
        }
      }
    });

    const feeEl = document.getElementById("walletFee");
    if (feeEl) feeEl.textContent = fmtINR(fee);
  }

  function syncProviderCards() {
    const { pct, fee, available, withdrawnTotal } = calcAmounts();

    const availEl = document.getElementById("walletAvailable");
    if (availEl) availEl.textContent = fmtINR(available);

    const feeEl = document.getElementById("walletFee");
    if (feeEl) feeEl.textContent = fmtINR(fee);

    const wdrEl = document.getElementById("walletWithdrawn");
    if (wdrEl) wdrEl.textContent = fmtINR(withdrawnTotal);

    const root = document.getElementById("view-provider") || document.body;
    Array.from(root.querySelectorAll(".stat, .card, div")).forEach((box) => {
      if (box.children.length > 5) return;
      const txt = box.textContent || "";
      if (/total\s*earnings/i.test(txt) && !/available/i.test(txt)) {
        const n = Array.from(box.querySelectorAll("strong, b, h2, h3, div, span")).find(
          (el) => el.children.length === 0 && /^₹\s*[\d,]+$/.test((el.textContent || "").trim())
        );
        if (n) n.textContent = fmtINR(FIXED_GROSS);
      }
      if (/available\s*payout/i.test(txt) && /platform\s*cut/i.test(txt)) {
        const n = Array.from(box.querySelectorAll("strong, b, h2, h3, div, span")).find(
          (el) => el.children.length === 0 && /^₹\s*[\d,]+$/.test((el.textContent || "").trim())
        );
        if (n) n.textContent = fmtINR(available);
      }
      if (/platform\s*fee/i.test(txt)) {
        const n = Array.from(box.querySelectorAll("strong, b, h2, h3, div, span")).find(
          (el) => el.children.length === 0 && /^₹\s*[\d,]+$/.test((el.textContent || "").trim())
        );
        if (n) n.textContent = fmtINR(fee);
      }
    });

    syncPlatformFeeText(pct, fee);
  }

  // Clickable Commission Edit Modal (बड़ा मोबाइल साइज + 1% - 90% फ़िक्स वैलिडेशन)
  function ensureCommModal() {
    let m = document.getElementById("rcCommModal");
    if (m) return m;
    m = document.createElement("div");
    m.id = "rcCommModal";
    m.style.cssText =
      "display:none;position:fixed;inset:0;z-index:99999;background:rgba(15,23,42,0.62);align-items:center;justify-content:center;padding:14px;";
    m.innerHTML = `
      <div style="width:100%;max-width:440px;background:#fff;border-radius:18px;padding:22px;box-shadow:0 22px 50px rgba(0,0,0,0.28);font-family:inherit;">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;">
          <strong style="font-size:18px;color:#111827;">Edit Platform Commission (%)</strong>
          <button type="button" id="rcCommX" style="border:none;background:#f3f4f6;width:34px;height:34px;border-radius:10px;font-size:15px;font-weight:800;cursor:pointer;">✕</button>
        </div>
        <input id="rcCommVal" type="number" min="1" max="90" step="0.5" style="width:100%;box-sizing:border-box;padding:12px 14px;border:1.5px solid #d1d5db;border-radius:12px;font-size:17px;font-weight:800;margin-bottom:18px;" />
        <div style="display:flex;gap:10px;justify-content:flex-end;">
          <button type="button" id="rcCommNo" style="padding:10px 16px;border-radius:11px;border:1px solid #d1d5db;background:#fff;color:#374151;font-size:14px;font-weight:700;cursor:pointer;">Cancel</button>
          <button type="button" id="rcCommYes" style="padding:10px 18px;border-radius:11px;border:none;background:#dc2626;color:#fff;font-size:14px;font-weight:800;cursor:pointer;">Save & Sync</button>
        </div>
      </div>
    `;
    document.body.appendChild(m);
    const close = () => { m.style.display = "none"; };
    m.querySelector("#rcCommX").addEventListener("click", close);
    m.querySelector("#rcCommNo").addEventListener("click", close);
    m.addEventListener("click", (e) => { if (e.target === m) close(); });
    m.querySelector("#rcCommYes").addEventListener("click", () => {
      const v = Number(m.querySelector("#rcCommVal").value);
      if (!Number.isFinite(v) || v < 1 || v > 90) {
        if (typeof window.toast === "function") {
          window.toast("कृपया 1% से 90% के बीच कमीशन डालें (0% मान्य नहीं है)।");
        }
        return;
      }
      const saved = setCommPct(v);
      close();
      renderAll();
      if (typeof window.toast === "function") {
        window.toast(`Platform Commission ${saved}% सिंक हो गया!`);
      }
    });
    return m;
  }

  function addCommButton(panel) {
    const pct = getCommPct();
    const card = Array.from(panel.querySelectorAll(".stat, .card, div")).find(
      (c) => c.children.length <= 5 && /platform\s*commission/i.test(c.textContent || "") && /%\s*$/.test((c.textContent || "").trim())
    );
    if (!card) return;
    const pctLeaf = Array.from(card.querySelectorAll("strong, b, div, span")).find(
      (el) => el.children.length === 0 && /^\d+(?:\.\d+)?\s*%$/.test((el.textContent || "").trim())
    );
    if (pctLeaf) pctLeaf.textContent = `${pct}%`;

    if (!card.querySelector(".rc-edit-comm-btn")) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn-light rc-edit-comm-btn";
      btn.textContent = "Edit";
      btn.style.cssText = "margin-top:6px;padding:4px 11px;font-size:12px;font-weight:800;border-radius:8px;cursor:pointer;";
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        const m = ensureCommModal();
        m.querySelector("#rcCommVal").value = String(getCommPct());
        m.style.display = "flex";
      });
      card.appendChild(btn);
    }
  }

  // Pay Now & Paid Info Modal (बड़ा मोबाइल साइज + बड़ा फ़ॉन्ट)
  function ensureConfirmModal() {
    let m = document.getElementById("rcConfirmInfoModal");
    if (m) return m;
    m = document.createElement("div");
    m.id = "rcConfirmInfoModal";
    m.style.cssText =
      "display:none;position:fixed;inset:0;z-index:99999;background:rgba(15,23,42,0.62);align-items:center;justify-content:center;padding:14px;";
    m.innerHTML = `
      <div style="width:100%;max-width:440px;background:#fff;border-radius:18px;padding:22px;box-shadow:0 22px 50px rgba(0,0,0,0.28);font-family:inherit;">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;">
          <strong style="font-size:18px;color:#111827;">Payout Details & Confirmation</strong>
          <button type="button" id="rcInfoX" style="border:none;background:#f3f4f6;width:34px;height:34px;border-radius:10px;font-size:15px;font-weight:800;cursor:pointer;">✕</button>
        </div>
        <div id="rcInfoBox" style="background:#f9fafb;border:1.5px solid #e5e7eb;border-radius:12px;padding:15px;font-size:15px;line-height:1.75;color:#111827;margin-bottom:18px;"></div>
        <div style="display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap;">
          <button type="button" id="rcInfoCancel" style="padding:10px 16px;border-radius:11px;border:1px solid #d1d5db;background:#fff;color:#374151;font-size:14px;font-weight:700;cursor:pointer;">नहीं, रद्द करें</button>
          <button type="button" id="rcInfoConfirm" style="padding:10px 18px;border-radius:11px;border:none;background:#dc2626;color:#fff;font-size:14px;font-weight:800;cursor:pointer;">हाँ, Confirm Paid</button>
        </div>
      </div>
    `;
    document.body.appendChild(m);
    const close = () => { confirmTargetId = null; m.style.display = "none"; };
    m.querySelector("#rcInfoX").addEventListener("click", close);
    m.querySelector("#rcInfoCancel").addEventListener("click", close);
    m.addEventListener("click", (e) => { if (e.target === m) close(); });

    m.querySelector("#rcInfoConfirm").addEventListener("click", () => {
      if (!confirmTargetId) return;
      const wid = confirmTargetId;
      close();

      const list = getWithdrawals();
      const target = list.find((x) => String(x.id) === String(wid));
      if (!target || String(target.status).toLowerCase() === "paid") return;

      target.status = "Paid";
      setWithdrawals(list);

      if (target.fromProvider) {
        const w = getWallet();
        const amt = Number(target.amount) || 0;
        w.pendingTotal = Math.max(0, w.pendingTotal - amt);
        w.withdrawnTotal = w.withdrawnTotal + amt;
        setWallet(w);
      }

      renderAll();
      if (typeof window.toast === "function") {
        window.toast(`${target.id} (${fmtINR(target.amount)}) Paid — Wallet updated!`);
      }
    });
    return m;
  }

  function openInfoConfirm(item) {
    const m = ensureConfirmModal();
    const isPaid = String(item.status || "").toLowerCase() === "paid";
    confirmTargetId = isPaid ? null : item.id;
    m.querySelector("#rcInfoBox").innerHTML = `
      <div><strong>Request ID:</strong> ${esc(item.id)}</div>
      <div><strong>Provider:</strong> ${esc(item.provider)}</div>
      <div><strong>Method & Details:</strong> ${esc(item.method || "Bank Transfer")}</div>
      <div><strong>Amount:</strong> <span style="color:#b91c1c;font-size:16px;font-weight:800;">${fmtINR(item.amount)}</span></div>
      <div><strong>Date:</strong> ${esc(item.date || nowDateStr())}</div>
      <div><strong>Current Status:</strong> ${esc(item.status || "Pending")}</div>
    `;
    const confirmBtn = m.querySelector("#rcInfoConfirm");
    if (confirmBtn) {
      confirmBtn.style.display = isPaid ? "none" : "inline-block";
    }
    m.style.display = "flex";
  }

  function renderAdminD() {
    const panel = Array.from(document.querySelectorAll("#view-admin .panel")).find((p) =>
      /d\.\s*earnings\s*&\s*withdrawals/i.test(p.textContent || "")
    );
    if (!panel) return;

    addCommButton(panel);

    const tbody = panel.querySelector("table tbody");
    if (!tbody) return;

    const list = getWithdrawals();
    window.rcWithdrawals = list;

    tbody.innerHTML = list
      .map((item) => {
        const isPaid = String(item.status || "").toLowerCase() === "paid";
        const badge = isPaid
          ? `<span class="badge" style="background:#dcfce7;color:#166534;font-weight:800;">Paid</span>`
          : `<span class="badge pending" style="font-weight:800;">Pending</span>`;
        const action = isPaid
          ? `<div style="display:flex;align-items:center;justify-content:flex-end;gap:6px;flex-wrap:wrap;">
               <button type="button" class="btn-light" disabled style="opacity:0.75;cursor:default;font-weight:800;">Paid ✓</button>
               <button type="button" class="btn-light rc-pay-info-btn" data-wid="${esc(item.id)}" style="font-weight:800;padding:5px 10px;">Info</button>
             </div>`
          : `<button type="button" class="btn-red rc-pay-info-btn" data-wid="${esc(item.id)}" style="font-weight:800;">Pay Now</button>`;

        return `
          <tr>
            <td style="font-weight:800;">${esc(item.id)}</td>
            <td style="font-weight:800;">${esc(item.provider)} <small style="display:block;color:#6b7280;font-weight:600;">${esc(item.method || "")}</small></td>
            <td style="font-weight:800;">${fmtINR(item.amount)}</td>
            <td>${badge}</td>
            <td>${action}</td>
          </tr>
        `;
      })
      .join("");

    const pendingSum = list
      .filter((w) => String(w.status || "").toLowerCase() !== "paid")
      .reduce((s, w) => s + (Number(w.amount) || 0), 0);
    const totalPending = BASE_PENDING_EXTRA + pendingSum;

    Array.from(panel.querySelectorAll(".stat strong, div, span, strong, h3, h4")).forEach((el) => {
      if (el.children.length > 0) return;
      const t = (el.textContent || "").trim();
      if (/^₹\s*[\d,]+$/.test(t) && !t.includes("3,84,000")) {
        el.textContent = fmtINR(totalPending);
      }
    });

    tbody.querySelectorAll(".rc-pay-info-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        const wid = btn.dataset.wid;
        const target = getWithdrawals().find((x) => String(x.id) === String(wid));
        if (!target) return;
        openInfoConfirm(target);
      });
    });
  }

  function renderAll() {
    syncProviderCards();
    renderAdminD();
  }

  window.renderAdminWithdrawals = renderAdminD;
  window.rcSyncPayoutSystem = renderAll;

  function handleWithdrawSubmit(overlay) {
    const now = Date.now();
    if (now - lastSubmitAt < 1000) return;

    const { available } = calcAmounts();
    if (available <= 0) {
      if (typeof window.toast === "function") window.toast("No available balance to withdraw.");
      return;
    }

    const card = overlay.querySelector(".rc-pay-option.rc-selected");
    const methodName = card?.querySelector(".rc-pay-info strong")?.textContent?.trim() || "Bank Transfer";
    if (/swift/i.test(methodName) && /unavailable/i.test(methodName)) {
      if (typeof window.toast === "function") window.toast("Swift Transfer is currently unavailable.");
      return;
    }

    const reqs = Array.from(overlay.querySelectorAll("#rcPayDetails input[required], #rcPayDetails select[required]"));
    for (const r of reqs) {
      if (!(r.value || "").trim()) return;
    }

    const vals = Array.from(overlay.querySelectorAll("#rcPayDetails input:not([type='radio']):not([type='checkbox']), #rcPayDetails select"))
      .map((el) => (el.value || "").trim())
      .filter((v) => v && !/^select\b/i.test(v));
    const detail = vals.slice(0, 2).join(" • ");
    const fullMethod = detail ? `${methodName} (${detail})` : methodName;

    lastSubmitAt = now;

    const w = getWallet();
    const nameEl = document.getElementById("providerProfileName");
    const pname = (nameEl?.textContent || w.providerName || "Pradip gupta").replace(/✓/g, "").replace(/,\s*\d+$/, "").trim() || "Pradip gupta";

    const list = getWithdrawals();
    const maxN = list.reduce((m, x) => {
      const match = String(x.id || "").match(/(\d+)/);
      return match ? Math.max(m, Number(match[1])) : m;
    }, 901);
    const nextId = `WDR-${maxN + 1}`;

    list.unshift({
      id: nextId,
      userId: getCurrentUserId(),
      provider: pname,
      method: fullMethod,
      amount: available,
      status: "Pending",
      date: nowDateStr(),
      fromProvider: true
    });
    setWithdrawals(list);

    w.userId = getCurrentUserId();
    w.providerName = pname;
    w.pendingTotal = w.pendingTotal + available;
    setWallet(w);

    renderAll();

    if (typeof window.toast === "function") {
      window.toast(`${nextId} (${fmtINR(available)}) submitted — Pending Admin Approval`);
    }

    setTimeout(() => {
      overlay.querySelector(".rc-withdraw-close")?.click();
    }, 300);
  }

  document.addEventListener("click", (e) => {
    const btn = e.target.closest("#rcPayContinue, #rcVerifyUPI, button");
    if (!btn) return;
    const overlay = btn.closest("#rcWithdrawOverlay");
    if (!overlay) return;
    if (btn.id === "rcPayContinue" || btn.id === "rcVerifyUPI" || /^continue/i.test((btn.textContent || "").trim())) {
      if (btn.disabled) btn.disabled = false;
      handleWithdrawSubmit(overlay);
    }
  }, true);

  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-view], [data-go], #openWithdrawBtn")) {
      setTimeout(renderAll, 90);
    }
  }, true);

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(renderAll, 160));
  } else {
    setTimeout(renderAll, 160);
  }
})();





(() => {
  "use strict";
/* =========================================================
   RED CHILLI - PROVIDER TRANSACTION HISTORY (V5 SYNC READY)
   ========================================================= */
   
  const WDR_KEY = "rc_payout_withdrawals_v5";
  const COMM_KEY = "rc_payout_commission_v5";
  const LIVE_TX_KEY = "rc_provider_live_tx_v1";
  const STATS_KEY = "rc_provider_live_stats_v1";
  const DEFAULT_COMM_PCT = 20;

  const demoSessions = [
    { id: "RC-TXN-001", service: "Audio Session", name: "Rahul", amount: 20, status: "Successful", date: "03 Nov 2026", duration: "10 Minutes" },
    { id: "RC-TXN-002", service: "Video Session", name: "Priya", amount: 50, status: "Successful", date: "02 Nov 2026", duration: "15 Minutes" },
    { id: "RC-TXN-003", service: "Paid Chat", name: "Amit", amount: 40, status: "Pending", date: "01 Nov 2026", duration: "20 Minutes" },
    { id: "RC-TXN-005", service: "Audio Session", name: "Neha", amount: 30, status: "Failed", date: "29 Oct 2026", duration: "12 Minutes" },
    { id: "RC-TXN-007", service: "Video Session", name: "Anjali", amount: 60, status: "Successful", date: "27 Oct 2026", duration: "20 Minutes" },
    { id: "RC-TXN-008", service: "Paid Chat", name: "Rohit", amount: 25, status: "Pending", date: "26 Oct 2026", duration: "15 Minutes" },
    { id: "RC-TXN-009", service: "Audio Session", name: "Simran", amount: 40, status: "Successful", date: "25 Oct 2026", duration: "20 Minutes" },
    { id: "RC-TXN-010", service: "Video Session", name: "Karan", amount: 50, status: "Failed", date: "24 Oct 2026", duration: "10 Minutes" }
  ];

  function esc(val) {
    return String(val ?? "").replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    }[ch]));
  }

  function getCommPct() {
    try {
      const raw = localStorage.getItem(COMM_KEY);
      if (raw !== null && raw.trim() !== "") {
        const n = Number(raw);
        if (Number.isFinite(n) && n >= 1 && n <= 90) return n;
      }
    } catch (_) {}
    return DEFAULT_COMM_PCT;
  }

  function loadLiveSessions() {
    if (Array.isArray(window.rcLiveProviderTransactions)) {
      return window.rcLiveProviderTransactions;
    }
    try {
      const parsed = JSON.parse(localStorage.getItem(LIVE_TX_KEY) || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function saveLiveSessions(list) {
    window.rcLiveProviderTransactions = list;
    try {
      localStorage.setItem(LIVE_TX_KEY, JSON.stringify(list));
    } catch (_) {}
  }

  function parseNum(text) {
    const cleaned = String(text ?? "").replace(/[^0-9.-]/g, "");
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : 0;
  }

  function loadLiveStats() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STATS_KEY) || "null");
      if (parsed && typeof parsed === "object") {
        return {
          addedEarnings: Math.max(0, Math.round(Number(parsed.addedEarnings) || 0)),
          addedSessions: Math.max(0, Math.round(Number(parsed.addedSessions) || 0))
        };
      }
    } catch (_) {}
    return { addedEarnings: 0, addedSessions: 0 };
  }

  function saveLiveStats(stats) {
    try {
      localStorage.setItem(STATS_KEY, JSON.stringify(stats));
    } catch (_) {}
  }

  function updateDashboardCounters(addedAmount, addedSessionCount) {
    const stats = loadLiveStats();
    stats.addedEarnings += Math.max(0, Math.round(Number(addedAmount) || 0));
    stats.addedSessions += Math.max(0, Math.round(Number(addedSessionCount) || 0));
    saveLiveStats(stats);

    if (!stats.addedEarnings && !stats.addedSessions) return;

    const providerRoot =
      document.getElementById("providerTransactionHistory")?.closest("section, main, .dashboard, .provider-dashboard") ||
      document.body;

    const nodes = Array.from(providerRoot.querySelectorAll("div, span, p, h1, h2, h3, h4, strong, b"));

    for (const el of nodes) {
      if (el.children.length > 0) continue;
      if (el.closest("#adminPanel, [id*='admin' i], [class*='admin' i]")) continue;

      const txt = (el.textContent || "").trim();
      if (/total\s*earnings/i.test(txt) && txt.length < 40) {
        const parent = el.parentElement;
        if (!parent) continue;
        const valEl = Array.from(parent.children).find((c) => c !== el && /₹|\d/.test(c.textContent || ""));
        if (valEl) {
          if (valEl.dataset.baseValue === undefined) {
            valEl.dataset.baseValue = String(parseNum(valEl.textContent) - stats.addedEarnings);
          }
          const baseVal = Math.max(0, parseNum(valEl.dataset.baseValue));
          valEl.textContent = "₹" + (baseVal + stats.addedEarnings).toLocaleString("en-IN");
        }
      }

      if (/total\s*sessions/i.test(txt) && txt.length < 40) {
        const parent = el.parentElement;
        if (!parent) continue;
        const valEl = Array.from(parent.children).find((c) => c !== el && /\d/.test(c.textContent || ""));
        if (valEl) {
          if (valEl.dataset.baseValue === undefined) {
            valEl.dataset.baseValue = String(parseNum(valEl.textContent) - stats.addedSessions);
          }
          const baseVal = Math.max(0, parseNum(valEl.dataset.baseValue));
          const nextNum = baseVal + stats.addedSessions;
          valEl.textContent = /session/i.test(valEl.textContent || "") ? `${nextNum} Sessions` : String(nextNum);
        }
      }
    }
  }

  function getAllTransactions() {
    const pct = getCommPct();
    let wdrList = Array.isArray(window.rcWithdrawals) ? window.rcWithdrawals : [];
    if (!wdrList.length) {
      try {
        const parsed = JSON.parse(localStorage.getItem(WDR_KEY) || "[]");
        if (Array.isArray(parsed)) wdrList = parsed;
      } catch (_) {}
    }

    const withdrawals = wdrList.map((w) => {
      const amt = Math.max(0, Math.round(Number(w.amount) || 0));
      const isPaid = String(w.status || "").toLowerCase() === "paid";
      return {
        id: w.id || "WDR",
        service: "Withdrawal",
        name: w.method || w.provider || "Wallet Payout",
        amount: amt,
        fee: 0,
        earning: amt,
        status: isPaid ? "Paid" : (w.status || "Pending"),
        date: w.date || "Today",
        duration: "—"
      };
    });

    const sessions = [...loadLiveSessions(), ...demoSessions].map((tx) => {
      const amt = Math.max(0, Math.round(Number(tx.amount) || 0));
      const fee = Math.round((amt * pct) / 100);
      return {
        id: tx.id || "RC-TXN-LIVE",
        service: tx.service || "Audio Session",
        name: tx.name || tx.customer || "User",
        amount: amt,
        fee,
        earning: Math.max(0, amt - fee),
        status: tx.status || "Successful",
        date: tx.date || "Today",
        duration: tx.duration || "—"
      };
    });

    return [...withdrawals, ...sessions];
  }

  function setDropdownState(container, open) {
    const wrap = container.closest(".rc-tx-wrap") || container;
    const header = wrap.querySelector("#rcTxHeader, .rc-tx-header");
    const body = wrap.querySelector("#rcTxBody, .rc-tx-body");
    if (!header || !body) return;
    header.classList.toggle("active", open);
    body.classList.toggle("open", open);
    body.style.setProperty("display", open ? "block" : "none", "important");
  }

  function initProviderTransactionHistory() {
    const container = document.getElementById("providerTransactionHistory");
    if (!container) return;

    if (container.dataset.initialized !== "true") {
      container.dataset.initialized = "true";
      container.innerHTML = `
        <div class="rc-tx-wrap">
          <div class="rc-tx-header" id="rcTxHeader">
            <div class="rc-tx-heading">
              <span>💳</span>
              <span>Transaction History</span>
            </div>
            <span class="rc-tx-arrow">⌄</span>
          </div>
          <div class="rc-tx-body" id="rcTxBody">
            <div class="rc-tx-filters">
              <input type="search" class="rc-tx-search" id="rcTxSearch" placeholder="Search name or ID...">
              <select class="rc-tx-select" id="rcTxService">
                <option value="all">All Services</option>
                <option value="Audio Session">Audio Session</option>
                <option value="Video Session">Video Session</option>
                <option value="Paid Chat">Paid Chat</option>
                <option value="Withdrawal">Withdrawal</option>
              </select>
              <select class="rc-tx-select" id="rcTxStatus">
                <option value="all">All Status</option>
                <option value="Successful">Successful</option>
                <option value="Paid">Paid</option>
                <option value="Pending">Pending</option>
                <option value="Failed">Failed</option>
              </select>
            </div>
            <div class="rc-tx-list" id="rcTxList"></div>
            <div class="rc-tx-pagination" id="rcTxPagination"></div>
            <div class="rc-tx-note">Tap any card to see fee & net earning details.</div>
          </div>
        </div>
        <div class="rc-tx-modal" id="rcTxModal">
          <div class="rc-tx-modal-box">
            <div class="rc-tx-modal-top">
              <div class="rc-tx-modal-title">Transaction Details</div>
              <button type="button" class="rc-tx-close" id="rcTxClose">×</button>
            </div>
            <div id="rcTxModalContent"></div>
          </div>
        </div>
      `;
    }

    const q = (id) => container.querySelector("#" + id);
    const header = q("rcTxHeader");
    const body = q("rcTxBody");
    const search = q("rcTxSearch");
    const serviceFilter = q("rcTxService");
    const statusFilter = q("rcTxStatus");
    const list = q("rcTxList");
    const pagination = q("rcTxPagination");
    const modal = q("rcTxModal");
    const modalContent = q("rcTxModalContent");

    let currentPage = 1;
    const perPage = 5;

    function statusClass(status) {
      const s = String(status || "").toLowerCase();
      if (s === "paid" || s === "successful") return "successful";
      if (s === "failed") return "failed";
      return "pending";
    }

    function transactionIcon(service) {
      if (service === "Audio Session") return "🎧";
      if (service === "Video Session") return "📹";
      if (service === "Paid Chat") return "💬";
      return "💸";
    }

    function getFiltered() {
      const sv = (search?.value || "").toLowerCase().trim();
      const srv = serviceFilter?.value || "all";
      const st = statusFilter?.value || "all";

      return getAllTransactions().filter((tx) => {
        const matchSearch =
          !sv ||
          String(tx.name || "").toLowerCase().includes(sv) ||
          String(tx.id || "").toLowerCase().includes(sv) ||
          String(tx.service || "").toLowerCase().includes(sv);
        const matchService = srv === "all" || tx.service === srv;
        const matchStatus = st === "all" || String(tx.status).toLowerCase() === st.toLowerCase();
        return matchSearch && matchService && matchStatus;
      });
    }

    function openDetails(tx) {
      const isWithdrawal = tx.service === "Withdrawal";
      const pct = getCommPct();
      modalContent.innerHTML = `
        <div class="rc-tx-modal-amount">
          <small>${esc(tx.service)} · ${esc(tx.name)}</small>
          <strong>₹${esc(tx.amount)}</strong>
        </div>
        <div class="rc-tx-details">
          <div class="rc-tx-detail-row"><span>Transaction ID</span><strong>${esc(tx.id)}</strong></div>
          <div class="rc-tx-detail-row"><span>${isWithdrawal ? "Payout Method" : "User Name"}</span><strong>${esc(tx.name)}</strong></div>
          <div class="rc-tx-detail-row"><span>Service</span><strong>${esc(tx.service)}</strong></div>
          <div class="rc-tx-detail-row"><span>Duration</span><strong>${esc(tx.duration)}</strong></div>
          <div class="rc-tx-detail-row"><span>Amount</span><strong>₹${esc(tx.amount)}</strong></div>
          ${!isWithdrawal ? `
            <div class="rc-tx-detail-row"><span>Platform Fee (${esc(pct)}%)</span><strong>₹${esc(tx.fee)}</strong></div>
            <div class="rc-tx-detail-row"><span>Provider Earning</span><strong>₹${esc(tx.earning)}</strong></div>
          ` : ""}
          <div class="rc-tx-detail-row"><span>Date</span><strong>${esc(tx.date)}</strong></div>
          <div class="rc-tx-detail-row">
            <span>Status</span>
            <strong class="rc-tx-status ${statusClass(tx.status)}">${esc(tx.status)}</strong>
          </div>
        </div>
      `;
      modal.classList.add("show");
    }

    function renderPagination(totalPages) {
      if (totalPages <= 1) {
        pagination.innerHTML = "";
        return;
      }
      let html = `<button type="button" class="rc-tx-page-btn" data-page="${currentPage - 1}" ${currentPage === 1 ? "disabled" : ""}>‹</button>`;
      for (let i = 1; i <= totalPages; i++) {
        html += `<button type="button" class="rc-tx-page-btn ${i === currentPage ? "active" : ""}" data-page="${i}">${i}</button>`;
      }
      html += `<button type="button" class="rc-tx-page-btn" data-page="${currentPage + 1}" ${currentPage === totalPages ? "disabled" : ""}>›</button>`;
      pagination.innerHTML = html;

      pagination.querySelectorAll("[data-page]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const p = Number(btn.dataset.page);
          if (p >= 1 && p <= totalPages) {
            currentPage = p;
            renderList();
          }
        });
      });
    }

    function renderList() {
      const filtered = getFiltered();
      const totalPages = Math.ceil(filtered.length / perPage);
      if (currentPage > totalPages) currentPage = Math.max(1, totalPages);

      const start = (currentPage - 1) * perPage;
      const pageData = filtered.slice(start, start + perPage);

      if (!pageData.length) {
        list.innerHTML = `<div class="rc-tx-empty">No transactions found.</div>`;
      } else {
        list.innerHTML = pageData.map((tx) => `
          <div class="rc-tx-card" data-id="${esc(tx.id)}">
            <div class="rc-tx-left">
              <div class="rc-tx-icon">${transactionIcon(tx.service)}</div>
              <div class="rc-tx-info">
                <div class="rc-tx-service">${esc(tx.service)}</div>
                <div class="rc-tx-customer">${esc(tx.name)}</div>
                <div class="rc-tx-date">${esc(tx.date)}</div>
              </div>
            </div>
            <div class="rc-tx-right">
              <div class="rc-tx-amount">₹${esc(tx.amount)}</div>
              <span class="rc-tx-status ${statusClass(tx.status)}">${esc(tx.status)}</span>
            </div>
          </div>
        `).join("");
      }

      renderPagination(totalPages);

      list.querySelectorAll(".rc-tx-card").forEach((card) => {
        card.addEventListener("click", () => {
          const tx = getAllTransactions().find((item) => String(item.id) === String(card.dataset.id));
          if (tx) openDetails(tx);
        });
      });
    }

    if (header && body && header.dataset.bound !== "true") {
      header.dataset.bound = "true";
      header.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopImmediatePropagation();
        const currentlyOpen = body.classList.contains("open") || body.style.display === "block";
        setDropdownState(container, !currentlyOpen);
      }, true);

      search?.addEventListener("input", () => { currentPage = 1; renderList(); });
      serviceFilter?.addEventListener("change", () => { currentPage = 1; renderList(); });
      statusFilter?.addEventListener("change", () => { currentPage = 1; renderList(); });
      q("rcTxClose")?.addEventListener("click", () => modal.classList.remove("show"));
      modal?.addEventListener("click", (e) => { if (e.target === modal) modal.classList.remove("show"); });
    }

    renderList();
  }

  window.rcRecordProviderTransaction = function ({ service, name, amount, duration = "—", status = "Successful", date }) {
    const cleanName = String(name || "User").trim();
    const cleanAmount = Math.max(0, Math.round(Number(amount) || 0));
    const cleanStatus = status || "Successful";
    const newTx = {
      id: "RC-LIVE-" + Date.now().toString().slice(-6),
      service: service || "Audio Session",
      name: cleanName,
      amount: cleanAmount,
      status: cleanStatus,
      date: date || new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }),
      duration
    };

    const updated = [newTx, ...loadLiveSessions()];
    saveLiveSessions(updated);

    const isSuccess = ["successful", "paid"].includes(String(cleanStatus).toLowerCase());
    updateDashboardCounters(isSuccess ? cleanAmount : 0, 1);

    initProviderTransactionHistory();
    return newTx;
  };

  window.renderProviderTransactionHistory = initProviderTransactionHistory;

  const prevSync = window.rcSyncPayoutSystem;
  window.rcSyncPayoutSystem = function () {
    if (typeof prevSync === "function") prevSync();
    initProviderTransactionHistory();
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      setTimeout(() => {
        initProviderTransactionHistory();
        updateDashboardCounters(0, 0);
      }, 180);
    });
  } else {
    setTimeout(() => {
      initProviderTransactionHistory();
      updateDashboardCounters(0, 0);
    }, 180);
  }
})();






(() => {
  "use strict";
  /* =========================================================
     ye dashboard ke 
Your matches
Profile views
New likes profile strength auto fetch
     ========================================================= */

  const TOTAL_BOXES = 26;
  const STORAGE_KEYS = {
    likes: "rc_final_likes_v1",
    matches: "rc_final_matches_v1"
  };

  function readLocalArray(key, fallbackArr) {
    try {
      const raw = localStorage.getItem(key);
      if (raw !== null) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (_) {}
    return Array.isArray(fallbackArr) ? fallbackArr : [];
  }

  function getActiveLikes() {
    if (Array.isArray(window.likes)) return window.likes;
    if (typeof likes !== "undefined" && Array.isArray(likes)) return likes;
    return readLocalArray(STORAGE_KEYS.likes, []);
  }

  function getActiveMatches() {
    if (Array.isArray(window.matches)) return window.matches;
    if (typeof matches !== "undefined" && Array.isArray(matches)) return matches;
    return readLocalArray(STORAGE_KEYS.matches, []);
  }

  // 1. 26 बॉक्सेस की सटीक गिनती और प्रतिशत कैलकुलेशन (Cloud + Form दोनों से)
  window.calculateAndRenderProfileStrength = function (cloudProfile) {
    // अगर बाहर से क्लाउड डेटा पास हो तो वो लो, वरना window/local से उठाओ
    const p = cloudProfile || window.currentUserProfile || window.myProfile || {};
    let filledCount = 0;

    // मददगार फ़ंक्शन: पहले इनपुट देखेगा, खाली हो तो क्लाउड डेटा (p) देखेगा
    const getVal = (id, ...keys) => {
      const elVal = document.getElementById(id)?.value?.trim();
      if (elVal) return elVal;
      for (const k of keys) {
        if (p[k] !== undefined && p[k] !== null && String(p[k]).trim() !== "") {
          return String(p[k]).trim();
        }
      }
      return "";
    };

    const inputChecks = [
      () => { const v = getVal("profileName", "name", "displayName"); return v && v !== "Chilli" && v !== "Member"; },
      () => Boolean(getVal("profileEmail", "email")),
      () => Number(getVal("profileAge", "age") || 0) >= 18,
      () => { const v = getVal("profilePronouns", "pronouns"); return v && v !== "Prefer not to say"; },
      () => Boolean(getVal("profileIntent", "intent", "relationshipGoal")),
      () => Boolean(getVal("profileCity", "city", "location")),
      () => Boolean(getVal("profileBio", "bio", "about")),
      () => {
        const v = getVal("profileInterests", "interests");
        return Boolean(v) || (Array.isArray(p.interests) && p.interests.length > 0);
      },
      () => { const v = getVal("profileGender", "gender"); return v && v !== "" && v !== "Choose gender"; },
      () => Boolean(getVal("profilePhone", "phone", "mobile"))
    ];
    inputChecks.forEach(fn => { if (fn()) filledCount++; });

    // फ़ोटो गिनती: HTML slot या क्लाउड photos array दोनों से
    const cloudPhotos = Array.isArray(p.photos) ? p.photos.filter(Boolean) : (p.photoURL ? [p.photoURL] : []);
    let domPhotos = 0;
    for (let i = 1; i <= 6; i++) {
      if (document.querySelector(`#photoSlot${i} img`)) domPhotos++;
    }
    filledCount += Math.max(domPhotos, Math.min(cloudPhotos.length, 6));

    // डिटेल्स गिनती: profileSelections या क्लाउड details दोनों से
    const detailKeys = [
      "Looking for", "Open to...", "Add languages", "Zodiac", "Education",
      "Family Plans", "Communication Style", "Love Style", "Pets", "Workout"
    ];
    const selObj = (typeof profileSelections !== "undefined" && profileSelections) ? profileSelections : {};
    const cloudDetails = p.details || p.selections || p;

    detailKeys.forEach(key => {
      const fromDom = Array.isArray(selObj[key]) && selObj[key].length > 0;
      const fromCloud =
        (Array.isArray(cloudDetails[key]) && cloudDetails[key].length > 0) ||
        (typeof cloudDetails[key] === "string" && cloudDetails[key].trim() !== "");
      if (fromDom || fromCloud) {
        filledCount++;
      }
    });

    filledCount = Math.min(filledCount, TOTAL_BOXES);
    const percentage = Math.round((filledCount / TOTAL_BOXES) * 100);
    const leftCount = TOTAL_BOXES - filledCount;

    const pctEl = document.getElementById("profileStrengthPercent");
    const barEl = document.getElementById("profileStrengthBar");
    const txtEl = document.getElementById("profileStrengthText");

    if (pctEl) pctEl.textContent = percentage + "%";
    if (barEl) barEl.style.width = percentage + "%";
    if (txtEl) {
      if (leftCount === 0) {
        txtEl.innerHTML = `<strong style="color:#16a34a;">26/26 completed · 100% Verified Ready!</strong><br>Your profile is fully optimized for top matches, higher visibility, and seamless audio/video connections.`;
      } else if (percentage >= 80) {
        txtEl.innerHTML = `<strong>${filledCount}/26 completed (${leftCount} left)</strong> · Almost there! Complete the remaining details to unlock maximum visibility and trusted connections.`;
      } else if (percentage >= 40) {
        txtEl.innerHTML = `<strong>${filledCount}/26 completed (${leftCount} left)</strong> · Great start! Add your bio, photos, and preferences so people can discover and connect with you easily.`;
      } else {
        txtEl.innerHTML = `<strong>${filledCount}/26 completed (${leftCount} left)</strong> · Complete your profile details, photos, and interests to get better matches and faster responses.`;
      }
    }
  };


  // New likes बॉक्स (अगर पेज में कोई कंटेनर मौजूद हो) को भी सिंक करना
  function renderNewLikesBox(finalLikes) {
    const box =
      document.getElementById("newLikesGrid") ||
      document.getElementById("newLikesBox") ||
      document.querySelector("[data-new-likes]");

    if (!box) return;

    if (!Array.isArray(finalLikes) || finalLikes.length === 0) {
      box.innerHTML = `<div class="empty">No new likes yet.</div>`;
      return;
    }

    if (typeof personCard === "function") {
      box.innerHTML = finalLikes.slice(0, 6).map(p => personCard(p, "like")).join("");
      if (typeof window.bindCards === "function") window.bindCards(box);
    }
  }

  // 2. Dashboard Stats + Green Sub-texts रेंडर करने का फंक्शन
  window.renderDashboardCounters = function (fsData = null) {
    const localMatches = getActiveMatches();
    const localLikes = getActiveLikes();

    const fsMatches = fsData && Array.isArray(fsData.matches) ? fsData.matches : null;
    const fsLikesReceived = fsData && Array.isArray(fsData.likesReceived) ? fsData.likesReceived : null;

    const finalMatches = fsMatches !== null ? fsMatches : localMatches;
    const finalLikes = fsLikesReceived !== null && fsLikesReceived.length > 0 ? fsLikesReceived : localLikes;

    const weeklyNewMatches = Number(
      fsData?.weeklyMatches ??
      (Array.isArray(fsData?.weeklyMatchIds) ? fsData.weeklyMatchIds.length : finalMatches.length)
    );

    const currentViews = Number(fsData?.profileViews ?? window.rcRealViews ?? 0);
    const previousViews = Number(fsData?.previousProfileViews ?? window.rcPrevViews ?? 0);

    let growthPercent = Number(fsData?.viewsGrowth);
    if (!Number.isFinite(growthPercent)) {
      if (previousViews > 0) {
        growthPercent = Math.round(((currentViews - previousViews) / previousViews) * 100);
      } else {
        growthPercent = currentViews > 0 ? 18 : 0;
      }
    }

    const matchStatEl = document.getElementById("matchStat");
    const matchSubEl = document.getElementById("matchSubText");
    if (matchStatEl) matchStatEl.textContent = finalMatches.length;
    if (matchSubEl) {
      matchSubEl.textContent = `+${Math.max(0, weeklyNewMatches)} this week`;
    }

    const viewStatEl = document.getElementById("viewStat");
    const viewSubEl = document.getElementById("viewSubText");
    if (viewStatEl) viewStatEl.textContent = currentViews;
    if (viewSubEl) {
      if (growthPercent > 0) viewSubEl.textContent = `↑ ${growthPercent}%`;
      else if (growthPercent < 0) viewSubEl.textContent = `↓ ${Math.abs(growthPercent)}%`;
      else viewSubEl.textContent = `↑ 0%`;
    }

    const likeStatEl = document.getElementById("likeStat");
    const likeSubEl = document.getElementById("likeSubText");
    if (likeStatEl) likeStatEl.textContent = finalLikes.length;
    if (likeSubEl) {
      likeSubEl.textContent = finalLikes.length > 0 ? "Waiting for you" : "No likes yet";
    }

    renderNewLikesBox(finalLikes);
  };

  // 3. Profile Views बढ़ाने का फंक्शन (जब कोई दूसरा यूज़र प्रोफाइल खोले)
  window.trackProfileView = async function (targetUserId) {
    if (!targetUserId) return;
    if (typeof firebase === "undefined" || !firebase.auth || !firebase.firestore) return;

    const currentUid = firebase.auth().currentUser?.uid;
    if (currentUid && currentUid === targetUserId) return;

    try {
      await firebase.firestore().collection("users").doc(targetUserId).set({
        profileViews: firebase.firestore.FieldValue.increment(1)
      }, { merge: true });
    } catch (err) {
      console.error("Profile view increment error:", err);
    }
  };

  // Like / Delete बटन दबाने पर तुरंत Dashboard काउंटर और New likes बॉक्स अपडेट करें
  document.addEventListener("click", (e) => {
    const actionBtn = e.target.closest("[data-like], [data-pass], #likeCurrent, #superCurrent");
    if (!actionBtn) return;
    setTimeout(() => {
      window.renderDashboardCounters(window.rcLatestFsData || null);
    }, 90);
  });

  function bindRealUserDashboardStats() {
    window.renderDashboardCounters(null);

    if (typeof firebase === "undefined" || !firebase.auth || !firebase.firestore) return;

    firebase.auth().onAuthStateChanged((user) => {
      if (!user || !user.uid) return;
      const db = firebase.firestore();

      db.collection("users").doc(user.uid).onSnapshot((doc) => {
        if (!doc.exists) return;
        const data = doc.data() || {};
        window.rcLatestFsData = data;
        window.rcRealViews = Number(data.profileViews || 0);
        window.rcPrevViews = Number(data.previousProfileViews || 0);

        window.renderDashboardCounters(data);
        setTimeout(window.calculateAndRenderProfileStrength, 300);
      });
    });
  }

  document.addEventListener("input", (e) => {
    if (e.target.closest("#profileForm")) window.calculateAndRenderProfileStrength();
  });
  document.addEventListener("change", (e) => {
    if (e.target.closest("#profileForm")) window.calculateAndRenderProfileStrength();
  });
  document.getElementById("profileModalSave")?.addEventListener("click", () => {
    setTimeout(window.calculateAndRenderProfileStrength, 100);
  });

  document.addEventListener("DOMContentLoaded", () => {
    setTimeout(() => {
      window.calculateAndRenderProfileStrength();
      window.renderDashboardCounters(null);
    }, 300);
    bindRealUserDashboardStats();
  });
})();





(() => {
  "use strict";
/* =========================================================
   RED CHILLI — AUDIO +vidio CALLING card section dashboard me,FIXED ORDER & BOOST ON MY PROFILE ONLY
   - Straight order (no reverse/jumpy shifting)
   - "🔥 Boosted" badge ONLY on user's own auto-fetched profile
   - 10s sync keeps own boosted profile active ONLY while Online + Boost active
   - Two stacked lines (Row 1 + Row 2) in Audio & Video rails
   ========================================================= */

  const PLAN_KEY = "rc_demo_plan";
  const BOOST_END_KEY = "rc_demo_boost_end_at";
  const PAUSE_DURATION_MS = 12000;
  const VIDEO_CALL_PAGE_PATH = "/Extra code check /vidio call.html";
  const VIDEO_CALL_COIN_COST = 10;
  const COIN_ALERT_MESSAGE =
    "At the very least, for a genuine connection and a call 10 Chilli Coins it's essential—collect coins and stay active.";

  let audioCycleStep = 0;
  let videoCycleStep = 0;
  let rotationPausedUntil = 0;

  const DEFAULT_AUDIO_CARDS = [
    {
      id: "audio-1",
      name: "Aanya",
      age: 26,
      city: "Ranchi",
      gender: "Woman",
      relationshipGoal: "Long-term relationship",
      bio: "Love travelling, music and meaningful conversations.",
      tags: ["Travel", "Coffee"],
      verified: true,
      photo: "",
      isOnline: false,
      audioAvailable: true,
      videoAvailable: true
    },
    {
      id: "audio-2",
      name: "Meera",
      age: 24,
      city: "Bokaro",
      gender: "Woman",
      relationshipGoal: "New friends & chats",
      bio: "Books, music and exploring new places.",
      tags: ["Books", "Music"],
      verified: true,
      photo: "",
      isOnline: false,
      audioAvailable: true,
      videoAvailable: true
    },
    {
      id: "audio-3",
      name: "Sara",
      age: 28,
      city: "Dhanbad",
      gender: "Woman",
      relationshipGoal: "Meaningful connection",
      bio: "Nature lover and weekend explorer.",
      tags: ["Nature", "Food"],
      verified: false,
      photo: "",
      isOnline: false,
      audioAvailable: true,
      videoAvailable: true
    },
    {
      id: "audio-4",
      name: "Ishita",
      age: 25,
      city: "Jamshedpur",
      gender: "Woman",
      relationshipGoal: "Coffee & good vibes",
      bio: "Art, cafes and good conversations.",
      tags: ["Art", "Cafes"],
      verified: true,
      photo: "",
      isOnline: false,
      audioAvailable: true,
      videoAvailable: true
    },
    {
      id: "audio-5",
      name: "Riya",
      age: 27,
      city: "Kolkata",
      gender: "Woman",
      relationshipGoal: "Fun & spontaneous plans",
      bio: "Fitness, films and spontaneous plans.",
      tags: ["Fitness", "Films"],
      verified: false,
      photo: "",
      isOnline: false,
      audioAvailable: true,
      videoAvailable: true
    },
    {
      id: "audio-6",
      name: "Kavya",
      age: 23,
      city: "Patna",
      gender: "Woman",
      relationshipGoal: "Genuine conversations",
      bio: "Evening walks, playlists and honest chats.",
      tags: ["Music", "Walks"],
      verified: true,
      photo: "",
      isOnline: false,
      audioAvailable: true,
      videoAvailable: true
    },
    {
      id: "audio-7",
      name: "Neha",
      age: 26,
      city: "Bhubaneswar",
      gender: "Woman",
      relationshipGoal: "Long-term relationship",
      bio: "Foodie, travel diaries and calm vibes.",
      tags: ["Food", "Travel"],
      verified: false,
      photo: "",
      isOnline: false,
      audioAvailable: true,
      videoAvailable: true
    },
    {
      id: "audio-8",
      name: "Tanya",
      age: 25,
      city: "Varanasi",
      gender: "Woman",
      relationshipGoal: "New friends & chats",
      bio: "Late-night talks, cinema and chai.",
      tags: ["Cinema", "Chai"],
      verified: true,
      photo: "",
      isOnline: false,
      audioAvailable: true,
      videoAvailable: true
    }
  ];

  function ensureTwoRowRailStyle() {
    if (document.getElementById("rcTwoRowCallingRailStyle")) return;
    const style = document.createElement("style");
    style.id = "rcTwoRowCallingRailStyle";
    style.textContent = `
      .rc-calling-two-lines {
        display: flex;
        flex-direction: column;
        gap: 12px;
        width: 100%;
      }
      .rc-calling-line-row {
        display: flex;
        align-items: stretch;
        gap: 12px;
        overflow-x: auto;
        overflow-y: hidden;
        scroll-behavior: smooth;
        padding-bottom: 4px;
      }
      .rc-calling-line-row .dating-card {
        flex: 0 0 auto;
      }
    `;
    document.head.appendChild(style);
  }

  function escCalling(v) {
    return String(v ?? "").replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[ch]));
  }

  function cleanGenderValue(raw) {
    const g = String(raw || "").trim();
    if (!g || /^choose\s*gender$/i.test(g) || /^prefer\s*not\s*to\s*say$/i.test(g)) {
      return "";
    }
    return g;
  }

  function findGenderValue() {
    const candidates = [
      document.getElementById("profileGender"),
      document.getElementById("gender"),
      document.querySelector('#profileForm select[id*="gender" i]'),
      document.querySelector('#profileForm input[id*="gender" i]'),
      document.querySelector('#profileForm select[name*="gender" i]'),
      document.querySelector('#profileForm [data-field*="gender" i]')
    ];

    for (const el of candidates) {
      if (!el) continue;
      if (el.tagName === "SELECT") {
        const optText = el.selectedOptions?.[0]?.textContent || el.value || "";
        const cleaned = cleanGenderValue(optText);
        if (cleaned) return cleaned;
      } else {
        const cleaned = cleanGenderValue(el.value);
        if (cleaned) return cleaned;
      }
    }

    const labels = Array.from(document.querySelectorAll("#profileForm label, #view-profile label"));
    const gLabel = labels.find((l) => /^\s*gender\b/i.test(l.textContent || ""));
    if (gLabel) {
      const ctrl = gLabel.parentElement?.querySelector("select, input");
      if (ctrl) {
        const raw = ctrl.tagName === "SELECT"
          ? (ctrl.selectedOptions?.[0]?.textContent || ctrl.value || "")
          : (ctrl.value || "");
        const cleaned = cleanGenderValue(raw);
        if (cleaned) return cleaned;
      }
    }
    return "";
  }

  function findRelationshipGoalValue() {
    const candidates = [
      document.getElementById("profileRelationshipGoal"),
      document.getElementById("relationshipGoal"),
      document.getElementById("profileGoal"),
      document.getElementById("profileIntent"),
      document.querySelector('#profileForm select[id*="goal" i]'),
      document.querySelector('#profileForm input[id*="goal" i]'),
      document.querySelector('#profileForm select[name*="goal" i]'),
      document.querySelector('#profileForm [data-field*="goal" i]')
    ];

    for (const el of candidates) {
      if (!el) continue;
      if (el.tagName === "SELECT") {
        const optText = el.selectedOptions?.[0]?.textContent || el.value || "";
        const clean = String(optText).trim();
        if (clean && !/^select\b/i.test(clean) && !/^choose\b/i.test(clean)) {
          return clean;
        }
      } else if (typeof el.value === "string" && el.value.trim()) {
        return el.value.trim();
      }
    }

    const labels = Array.from(document.querySelectorAll("#profileForm label, #view-profile label"));
    const goalLabel = labels.find((l) => /relationship\s*goal/i.test(l.textContent || ""));
    if (goalLabel) {
      const ctrl = goalLabel.parentElement?.querySelector("select, input");
      if (ctrl) {
        const val = ctrl.tagName === "SELECT"
          ? (ctrl.selectedOptions?.[0]?.textContent || ctrl.value || "")
          : (ctrl.value || "");
        if (String(val).trim()) return String(val).trim();
      }
    }
    return "";
  }

  function getActiveCallingPlan() {
    const schemaPlan = String(window.profileSchema?.plan || "").toLowerCase().trim();
    if (schemaPlan === "vip" || schemaPlan === "gold") return schemaPlan;
    if (window.profileSchema?.isVip) return "vip";

    const saved = String(localStorage.getItem(PLAN_KEY) || "Free").toLowerCase().trim();
    if (saved === "vip" || saved === "gold") return saved;
    return "";
  }

  function isCallingBoostActive() {
    const plan = getActiveCallingPlan();
    const endAt = Number(window.profileSchema?.boostUntil || 0);

    const demoBoost = (plan === "gold" || plan === "vip") && endAt > Date.now();
    const schemaBoost =
      Boolean(window.profileSchema?.isBoosted) &&
      (!window.profileSchema?.boostUntil || Number(window.profileSchema.boostUntil) > Date.now());
    return demoBoost || schemaBoost;
  }

  function isRotationPaused() {
    return Date.now() < rotationPausedUntil;
  }

  function pauseAudioRotation(durationMs = PAUSE_DURATION_MS) {
    rotationPausedUntil = Math.max(rotationPausedUntil, Date.now() + durationMs);
  }

  function getCallingPlanBadgeHtml(profile) {
    const pPlan = String(profile?.plan || (profile?.isVip ? "vip" : "")).toLowerCase().trim();
    const activePlan = pPlan || getActiveCallingPlan();

    if (activePlan === "vip") {
      return ` <span class="rc-call-plan-badge" style="display:inline-flex;align-items:center;justify-content:center;background:#ffbe3b;color:#3b2300;padding:2px 7px;border-radius:999px;font-size:10px;font-weight:800;line-height:1.1;letter-spacing:0.4px;vertical-align:middle;">VIP</span>`;
    }
    if (activePlan === "gold") {
      return ` <span class="rc-call-plan-badge" style="display:inline-flex;align-items:center;justify-content:center;background:#fff0c2;color:#7a4b00;border:1px solid #f3cb69;padding:2px 7px;border-radius:999px;font-size:10px;font-weight:800;line-height:1.1;letter-spacing:0.4px;vertical-align:middle;">GOLD</span>`;
    }
    return "";
  }

  function getOnlineBadgeHtml(profile) {
    if (!profile || !profile.isOnline) return "";
    return `
      <span class="rc-call-online-badge" style="position:absolute;top:10px;right:10px;z-index:4;display:inline-flex;align-items:center;gap:5px;padding:3px 8px;border-radius:999px;font-size:10px;font-weight:700;background:rgba(16,185,129,0.92);color:#fff;box-shadow:0 2px 8px rgba(16,185,129,0.35);">
        <span style="width:6px;height:6px;border-radius:50%;background:#ecfdf5;display:inline-block;"></span>
        Online
      </span>
    `;
  }

  function isProviderOnlineMode() {
    const btn = document.getElementById("toggleOnlineBtn");
    const statusEl = document.getElementById("providerStatusText");
    const btnText = String(btn?.textContent || "").trim().toLowerCase();
    const statusText = String(statusEl?.textContent || "").trim().toLowerCase();

    if (btnText.includes("go online") || statusText.includes("offline")) {
      return false;
    }
    if (btnText.includes("go offline")) {
      return true;
    }
    return false;
  }

  function isServiceEnabled(type) {
    const audioChk = document.getElementById("serviceAudio");
    const videoChk = document.getElementById("serviceVideo");

    if (type === "audio") {
      return audioChk ? Boolean(audioChk.checked) : false;
    }
    if (type === "video") {
      return videoChk ? Boolean(videoChk.checked) : false;
    }
    return false;
  }

  function runAutoFetchSafely() {
    if (typeof window.autoFetchProfileData === "function") {
      try {
        return window.autoFetchProfileData() || {};
      } catch (_) {
        return {};
      }
    }
    return {};
  }

  function getAutoFetchedCallingProfile(connectionType = "audio") {
    const fetched = runAutoFetchSafely();
    const isOnlineNow = isProviderOnlineMode();

    const gender = cleanGenderValue(
      findGenderValue() || fetched.gender || window.profileSchema?.gender || ""
    );
    const relationshipGoal =
      findRelationshipGoalValue() ||
      fetched.relationshipGoal ||
      fetched.intent ||
      window.profileSchema?.intent ||
      "";

    const activePlan = getActiveCallingPlan();
    const boosted = isCallingBoostActive();

    const provNameRaw =
      document.getElementById("providerProfileName")?.textContent ||
      document.getElementById("providerCardName")?.textContent ||
      fetched.name ||
      document.getElementById("profileName")?.value ||
      "Provider";

    const cleanedNameLine = String(provNameRaw).replace(/[✓]/g, "").trim();
    const nameParts = cleanedNameLine.split(",");
    const resolvedName = (nameParts[0] || fetched.name || "Provider").trim();
    const resolvedAge = nameParts[1]
      ? Number(nameParts[1].trim()) || Number(fetched.age || document.getElementById("profileAge")?.value || 25)
      : Number(fetched.age || document.getElementById("profileAge")?.value || 25);

    const provId =
      (document.getElementById("providerProfileId")?.textContent || "").trim() ||
      localStorage.getItem("rcProviderID") ||
      "";

    const interestsList = Array.isArray(fetched.tags) && fetched.tags.length
      ? fetched.tags.slice(0, 3)
      : String(document.getElementById("profileInterests")?.value || "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 3);

    return {
      ...fetched,
      id: "my-calling-profile",
      isOwnProfile: true,
      name: resolvedName,
      age: resolvedAge,
      city: (fetched.city || document.getElementById("profileCity")?.value || "").trim(),
      gender,
      relationshipGoal,
      bio: (
        fetched.bio ||
        document.getElementById("profileBio")?.value ||
        (provId ? `ID: ${provId}` : "Available for live sessions")
      ).trim(),
      tags: interestsList,
      details: fetched.details || window.profileSchema?.details || {},

      photo:
        document.getElementById("providerProfilePhoto")?.currentSrc ||
        document.getElementById("providerProfilePhoto")?.src ||
        fetched.photo ||
        (Array.isArray(fetched.photos) ? fetched.photos[0] || "" : "") ||
        document.querySelector("#photoSlot1 img")?.currentSrc ||
        document.querySelector("#photoSlot1 img")?.src ||
        "",
      verified: fetched.verified !== false,
      plan: activePlan,
      isVip: activePlan === "vip",
            vipThemeOn: Boolean(fetched.vipThemeOn ?? window.profileSchema?.vipThemeOn),
      customAccent: fetched.customAccent || window.profileSchema?.customAccent || "none",
      customTag: fetched.customTag || window.profileSchema?.customTag || "",

      isBoosted: boosted,
      isOnline: isOnlineNow,
      audioAvailable: true,
      videoAvailable: true,
      connectionType
    };
  }

  function cycleCards(list, step) {
    if (!Array.isArray(list) || list.length <= 1) return Array.isArray(list) ? [...list] : [];
    const offset = ((step % list.length) + list.length) % list.length;
    return [...list.slice(offset), ...list.slice(0, offset)];
  }

  function getCurrentCoinBalance() {
    if (typeof coins !== "undefined" && !Number.isNaN(Number(coins))) {
      return Number(coins);
    }
    const coinText =
      document.getElementById("coinTop")?.textContent ||
      document.getElementById("walletBalance")?.textContent ||
      "0";
    const parsed = Number(String(coinText).replace(/[^\d.-]/g, ""));
    return Number.isNaN(parsed) ? 0 : parsed;
  }

  function ensureCoinAlertMessageText(requiredCoins) {
    const msgText = COIN_ALERT_MESSAGE.replace(/\b10\b/, String(requiredCoins));
    const msgEl =
      document.getElementById("coinAlertMsg") ||
      document.querySelector("#coinAlertModal p");
    if (msgEl) {
      msgEl.textContent = msgText;
    }
  }

  function triggerChilliCoinAlertPopup(requiredCoins = VIDEO_CALL_COIN_COST) {
    if (typeof openCoinAlertModal === "function") {
      openCoinAlertModal(requiredCoins);
      ensureCoinAlertMessageText(requiredCoins);
      return;
    }
    if (typeof window.openCoinAlertModal === "function") {
      window.openCoinAlertModal(requiredCoins);
      ensureCoinAlertMessageText(requiredCoins);
      return;
    }

    const modal = document.getElementById("coinAlertModal");
    if (modal) {
      ensureCoinAlertMessageText(requiredCoins);
      modal.classList.add("active");
      return;
    }

    if (typeof setView === "function") {
      setView("coins");
    }
  }

  function openVideoCallPopupWithCoinCheck(profile) {
    const currentBalance = getCurrentCoinBalance();

    if (currentBalance <= 0) {
      triggerChilliCoinAlertPopup(VIDEO_CALL_COIN_COST);
      return;
    }

    const params = new URLSearchParams();
    params.set("mode", "video");
    params.set("type", "video");
    if (profile?.id) params.set("id", String(profile.id));
    if (profile?.name) params.set("name", String(profile.name));
    if (profile?.age) params.set("age", String(profile.age));
    if (profile?.city) params.set("city", String(profile.city));
    params.set("t", String(Date.now()));

    const targetUrl = `${VIDEO_CALL_PAGE_PATH}?${params.toString()}`;

    if (typeof window.openVideoCall === "function") {
      window.openVideoCall(profile, targetUrl);
      return;
    }

    const videoModal = document.getElementById("videoCallModal");
    const videoFrame = document.getElementById("videoCallFrame");
    if (videoModal && videoFrame) {
      videoFrame.src = targetUrl;
      videoModal.classList.add("active");
      return;
    }

    window.location.href = targetUrl;
  }

  function buildCallingCardElement(profile, showBoostBadge = false, connectionType = "audio") {
    const card = document.createElement("article");
    card.className = "dating-card";
    if (profile.isOwnProfile) {
      card.dataset.myCallingCard = "true";
    }

    const photoHtml = profile.photo
      ? `<img src="${escCalling(profile.photo)}" alt="${escCalling(profile.name)}" loading="lazy" style="width:100%;height:100%;object-fit:cover;">`
      : `<div class="dating-photo-placeholder">${escCalling((profile.name || "U").charAt(0))}</div>`;

    const tagsHtml = Array.isArray(profile.tags)
      ? profile.tags.slice(0, 3).map((tag) => `<span class="dating-tag">${escCalling(tag)}</span>`).join("")
      : "";

    const boostBadgeHtml = showBoostBadge
      ? `<span class="rc-call-boost-badge" style="position:absolute;top:10px;left:10px;z-index:4;padding:3px 9px;border-radius:999px;font-size:10px;font-weight:800;background:linear-gradient(135deg,#ff2452,#ff8a00);color:#fff;box-shadow:0 4px 12px rgba(255,36,82,0.35);">🔥 Boosted</span>`
      : "";

    const planBadgeHtml = getCallingPlanBadgeHtml(profile);

    const metaParts = [
      profile.city ? `📍 ${escCalling(profile.city)}` : "",
      profile.gender ? escCalling(profile.gender) : ""
    ].filter(Boolean);

    const goalHtml = profile.relationshipGoal
      ? `<div class="dating-goal" style="font-size:11px;font-weight:700;color:#b91c1c;margin:3px 0;">💘 ${escCalling(profile.relationshipGoal)}</div>`
      : "";

    const isVideoCard = connectionType === "video";
    const btnLabel = isVideoCard ? "Video Call" : "Audio Call";

    card.innerHTML = `
      <div class="dating-card-photo" style="position:relative;">
        ${boostBadgeHtml}
        ${getOnlineBadgeHtml(profile)}
        ${photoHtml}
      </div>
      <div class="dating-card-content">
        <div class="dating-name">
          ${escCalling(profile.name)}
          <span class="dating-age">${escCalling(profile.age || "")}</span>
          ${profile.verified ? '<span class="dating-verified">✓</span>' : ""}
          ${planBadgeHtml}
        </div>
        ${metaParts.length ? `<div class="dating-location">${metaParts.join(" · ")}</div>` : ""}
        ${goalHtml}
        <div class="dating-bio">${escCalling(profile.bio || "")}</div>
        <div class="dating-tags">${tagsHtml}</div>
        <button class="dating-connect-btn" type="button">${btnLabel}</button>
      </div>
    `;

    card.addEventListener("pointerdown", () => pauseAudioRotation(), { passive: true });
    card.addEventListener("mouseenter", () => pauseAudioRotation(), { passive: true });

    card.querySelector("button")?.addEventListener("click", () => {
      pauseAudioRotation(15000);
      if (isVideoCard) {
        openVideoCallPopupWithCoinCheck(profile);
        return;
      }
      if (typeof window.openAudioCall === "function") {
        window.openAudioCall(profile);
      } else {
        window.dispatchEvent(
          new CustomEvent("redchilli:open-profile", {
            detail: { profile, connectionType: "audio" }
          })
        );
      }
    });

    return card;
  }

  function attachRowPauseListeners(rowEl) {
    if (!rowEl || rowEl.dataset.callingPauseBound) return;
    rowEl.dataset.callingPauseBound = "true";
    rowEl.addEventListener("touchstart", () => pauseAudioRotation(), { passive: true });
    rowEl.addEventListener("pointerdown", () => pauseAudioRotation(), { passive: true });
    rowEl.addEventListener("scroll", () => pauseAudioRotation(), { passive: true });
    rowEl.addEventListener("mouseenter", () => pauseAudioRotation(), { passive: true });
  }

  // Offline hone par own card bilkul nahi dikhega; Online + service enabled hone par hi dikhega
  function shouldShowOwnProviderInRail(connectionType) {
    const isOnline = isProviderOnlineMode();
    if (!isOnline) {
      audioCycleStep = 0;
      videoCycleStep = 0;
      return false;
    }
    return isServiceEnabled(connectionType);
  }

  function renderRailWithSync(railId, connectionType, baseList) {
    const rail = document.getElementById(railId);
    if (!rail) return;

    ensureTwoRowRailStyle();

    const cacheKey = connectionType === "video" ? "__rcBaseVideoProfiles" : "__rcBaseCallingProfiles";
    if (Array.isArray(baseList) && baseList.length) {
      window[cacheKey] = [...baseList];
    }

    const sourceList =
      Array.isArray(window[cacheKey]) && window[cacheKey].length
        ? window[cacheKey]
        : DEFAULT_AUDIO_CARDS;

    const isOnline = isProviderOnlineMode();
    const showOwn = shouldShowOwnProviderInRail(connectionType);
    const myProfile = showOwn ? getAutoFetchedCallingProfile(connectionType) : null;
    const boosted = isOnline && showOwn && isCallingBoostActive();

    if (!boosted) {
      if (connectionType === "video") videoCycleStep = 0;
      else audioCycleStep = 0;
    }

    const filteredOthers = sourceList
      .filter((p) => p && !p.isOwnProfile && p.id !== "my-calling-profile")
      .filter((p) =>
        connectionType === "video" ? p.videoAvailable !== false : p.audioAvailable !== false
      )
      .filter(
        (p) =>
          !myProfile ||
          String(p.name || "").trim().toLowerCase() !== String(myProfile.name || "").trim().toLowerCase()
      );

    const orderedCards = [];
    if (showOwn && myProfile) {
      orderedCards.push({
        ...myProfile,
        isOwnProfile: true,
        isOnline: true,
        isBoosted: boosted
      });
    }
    orderedCards.push(...filteredOthers);

    const finalCards = orderedCards.length ? orderedCards : [...DEFAULT_AUDIO_CARDS];
    const step = connectionType === "video" ? videoCycleStep : audioCycleStep;
    const cardsToRender = boosted ? cycleCards(finalCards, step) : finalCards;

    const splitIndex = Math.ceil(cardsToRender.length / 2);
    const topLineCards = cardsToRender.slice(0, splitIndex);
    const bottomLineCards = cardsToRender.slice(splitIndex);

    const wrapEl = document.createElement("div");
    wrapEl.className = "rc-calling-two-lines";

    const topRowEl = document.createElement("div");
    topRowEl.className = "rc-calling-line-row rc-calling-line-top";
    attachRowPauseListeners(topRowEl);

    topLineCards.forEach((profile) => {
      const showBoostBadge = Boolean(boosted && profile.isOwnProfile);
      topRowEl.appendChild(buildCallingCardElement(profile, showBoostBadge, connectionType));
    });
    wrapEl.appendChild(topRowEl);

    if (bottomLineCards.length) {
      const bottomRowEl = document.createElement("div");
      bottomRowEl.className = "rc-calling-line-row rc-calling-line-bottom";
      attachRowPauseListeners(bottomRowEl);

      bottomLineCards.forEach((profile) => {
        const showBoostBadge = Boolean(boosted && profile.isOwnProfile);
        bottomRowEl.appendChild(buildCallingCardElement(profile, showBoostBadge, connectionType));
      });
      wrapEl.appendChild(bottomRowEl);
    }

    rail.replaceChildren(wrapEl);
  }

  function renderCallingCardsWithSync(baseList) {
    renderRailWithSync("audioRail", "audio", baseList);
    renderRailWithSync("videoRail", "video", baseList);
  }

  window.renderAudioSliderCards = function (list) {
    renderCallingCardsWithSync(list);
  };

  window.renderVideoSliderCards = function (list) {
    renderRailWithSync("videoRail", "video", list);
  };

  window.syncCallingCardsFromFirebase = function (firebaseProfiles) {
    if (Array.isArray(firebaseProfiles) && firebaseProfiles.length) {
      const cleanList = firebaseProfiles.filter((p) => p && p.id !== "my-calling-profile");
      window.__rcBaseCallingProfiles = [...cleanList];
      window.__rcBaseVideoProfiles = [...cleanList];
    }
    renderCallingCardsWithSync();
  };

  function getCurrentUserProfileForDating() {
    const fetched = runAutoFetchSafely();

    const nameEl = document.getElementById("profileName");
    const ageEl = document.getElementById("profileAge");
    const cityEl = document.getElementById("profileCity");
    const bioEl = document.getElementById("profileBio");
    const interestsEl = document.getElementById("profileInterests");
    const slot1Img = document.querySelector("#photoSlot1 img");

    const name = String(fetched.name || nameEl?.value || "").trim();
    const age = Number(fetched.age || ageEl?.value || 0);
    const city = String(fetched.city || cityEl?.value || "").trim();
    const bio = String(fetched.bio || bioEl?.value || "").trim();
    const gender = cleanGenderValue(
      findGenderValue() || fetched.gender || window.profileSchema?.gender || ""
    );
    const relationshipGoal =
      findRelationshipGoalValue() ||
      fetched.relationshipGoal ||
      fetched.intent ||
      window.profileSchema?.intent ||
      "";
    const photo =
      fetched.photo ||
      (Array.isArray(fetched.photos) ? fetched.photos[0] || "" : "") ||
      slot1Img?.currentSrc ||
      slot1Img?.src ||
      "";

    const tags = Array.isArray(fetched.tags) && fetched.tags.length
      ? fetched.tags.slice(0, 3)
      : String(interestsEl?.value || "")
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean)
          .slice(0, 3);

    const hasUserInput = Boolean(
      (name && name !== "Chilli") || bio || city || gender || relationshipGoal || photo || tags.length
    );
    if (!hasUserInput) return null;

    const activePlan = getActiveCallingPlan();
    const boosted = isCallingBoostActive();

    return normalizeCardProfile(
      {
        ...fetched,
        id: "my-profile",
        name: name || "Chilli",
        age: age >= 18 ? age : 25,
        city: city || "",
        gender,
        relationshipGoal,
        bio: bio || "Good conversations and new vibes.",
        tags: tags.length ? tags : ["Connect", "Chat"],
        photo,
        verified: fetched.verified !== false,
        plan: activePlan,
        isVip: activePlan === "vip",
           vipThemeOn: Boolean(fetched.vipThemeOn ?? window.profileSchema?.vipThemeOn),
      customAccent: fetched.customAccent || window.profileSchema?.customAccent || "none",
      customTag: fetched.customTag || window.profileSchema?.customTag || "",
   
        isBoosted: boosted,
       boostUntil: Number(window.profileSchema?.boostUntil || 0)

      },
      window.profileSchema || {}
    );
  }

  function getSortedDatingProfiles() {
    const sourceList =
      Array.isArray(window.rcFirebaseProfiles) && window.rcFirebaseProfiles.length
        ? window.rcFirebaseProfiles
        : typeof profiles !== "undefined" && Array.isArray(profiles)
        ? profiles
        : [];

    const others = sourceList
      .filter((item) => item && item.id !== "my-profile")
      .map((item) => normalizeCardProfile(item));

    const myCard = getCurrentUserProfileForDating();
    const combined = myCard ? [myCard, ...others] : [...others];

    if (typeof getCardPriority === "function") {
      return combined.sort((a, b) => getCardPriority(b) - getCardPriority(a));
    }
    return combined;
  }

  if (typeof renderDashboard === "function" || document.getElementById("dashboardPeople")) {
    renderDashboard = function () {
      const root =
        document.getElementById("dashboardPeople") ||
        document.getElementById("dashboard People");
      if (!root) return;

      const list = getSortedDatingProfiles();
      root.innerHTML = list.map((p) => personCard(p, "discover")).join("");
      if (typeof bindCards === "function") {
        bindCards(root);
      }
    };
  }

  if (typeof renderDiscover === "function" || document.getElementById("discoverCard")) {
    renderDiscover = function () {
      const cardEl = document.getElementById("discoverCard");
      const list = getSortedDatingProfiles();
      if (!cardEl || !list.length) return;

      const idx = ((Number(currentIndex) || 0) % list.length + list.length) % list.length;
      const p = list[idx];
      const hasPhoto = Boolean(p.photo);
      const artStyle = hasPhoto
        ? `background:url('${escCalling(p.photo)}') center/cover no-repeat;`
        : `background:${escCalling(p.color || "#f3f4f6")};`;
      const badgeHtml = typeof getPlanBadgeHtml === "function" ? getPlanBadgeHtml(p) : "";

      const metaParts = [
        p.city ? `📍 ${escCalling(p.city)}` : "",
        p.gender ? escCalling(p.gender) : "",
        p.tags?.[0] ? `${escCalling(p.tags[0])} lover` : ""
      ].filter(Boolean);

      const goalLine = p.relationshipGoal
        ? `<div class="rc-discover-goal" style="font-size:12px;font-weight:700;color:#b91c1c;margin:4px 0;">💘 ${escCalling(p.relationshipGoal)}</div>`
        : "";

      cardEl.innerHTML = `
        <div class="hero-art ${hasPhoto ? "has-photo" : ""}" style="position:relative;${artStyle}">
          ${hasPhoto ? "" : '<div class="silhouette"></div>'}
        </div>
        <div class="hero-bio rc-discover-white-details" style="background:#ffffff;color:#111827;padding:14px 16px;text-align:left;">
          <div class="rc-discover-header" style="display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:4px;">
            <h2 style="margin:0;font-size:20px;font-weight:800;color:#111827;line-height:1.2;">
              ${escCalling(p.name)}${p.age ? `, ${escCalling(p.age)}` : ""}
            </h2>
            ${p.verified ? '<span class="verified" style="position:static;display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:999px;background:#2563eb;color:#fff;font-size:11px;font-weight:800;">✓</span>' : ""}
            ${badgeHtml}
          </div>
          ${metaParts.length ? `<p class="rc-discover-meta" style="margin:0 0 6px 0;font-size:12px;font-weight:600;color:#4b5563;">${metaParts.join(" · ")}</p>` : ""}
          ${goalLine}
          <p class="rc-discover-bio-text" style="margin:6px 0 10px 0;font-size:13px;color:#374151;line-height:1.45;">${escCalling(p.bio || "")}</p>
          <div class="tags" style="margin-bottom:12px;">
            ${(p.tags || []).map((t) => `<span class="tag">${escCalling(t)}</span>`).join("")}
          </div>
        </div>
        <div class="swipe-actions">
          <button class="pass" id="passCurrent" aria-label="Pass">×</button>
          <button class="star" id="superCurrent" aria-label="Super like">★</button>
          <button class="like" id="likeCurrent" aria-label="Like">♥</button>
        </div>
      `;

      document.getElementById("passCurrent").onclick = () => {
        currentIndex = (idx + 1) % list.length;
        renderDiscover();
        toast("Next profile (demo)");
      };
      document.getElementById("likeCurrent").onclick = () => {
        currentIndex = (idx + 1) % list.length;
        renderDiscover();
        toast(`You liked ${p.name} (demo) ❤️`);
      };
      document.getElementById("superCurrent").onclick = () => {
        if (typeof spendCoins === "function" && spendCoins(25, "Super Like")) {
          currentIndex = (idx + 1) % list.length;
          renderDiscover();
          toast(`Super Like sent to ${p.name} (demo)`);
        }
      };
    };
  }

  function bindCallingSyncListeners() {
    const syncDatingAndAutoFetch = () => {
      runAutoFetchSafely();
      if (typeof renderDashboard === "function") renderDashboard();
      if (document.getElementById("view-discover")?.classList.contains("active") && typeof renderDiscover === "function") {
        renderDiscover();
      }
    };

    const syncOnlineStatusOnly = () => {
      if (!isProviderOnlineMode()) {
        audioCycleStep = 0;
        videoCycleStep = 0;
      }
      runAutoFetchSafely();
      renderCallingCardsWithSync();
    };

    ["audioRail", "videoRail"].forEach((railId) => {
      const rail = document.getElementById(railId);
      if (rail && !rail.dataset.callingPauseBound) {
        rail.dataset.callingPauseBound = "true";
        rail.addEventListener("touchstart", () => pauseAudioRotation(), { passive: true });
        rail.addEventListener("pointerdown", () => pauseAudioRotation(), { passive: true });
        rail.addEventListener("scroll", () => pauseAudioRotation(), { passive: true });
        rail.addEventListener("mouseenter", () => pauseAudioRotation(), { passive: true });
      }
    });

    const toggleOnlineBtn = document.getElementById("toggleOnlineBtn");
    if (toggleOnlineBtn && !toggleOnlineBtn.dataset.rcToggleBound) {
      toggleOnlineBtn.dataset.rcToggleBound = "true";
      toggleOnlineBtn.addEventListener("click", () => {
  setTimeout(() => {
    syncOnlineStatusOnly();
    if (typeof window.rcSetOnlineStatus === "function") {
      window.rcSetOnlineStatus(isProviderOnlineMode());
    }
  }, 30);
});
    }

    ["serviceAudio", "serviceVideo", "serviceChat"].forEach((id) => {
      const chk = document.getElementById(id);
      if (chk && !chk.dataset.rcSrvBound) {
        chk.dataset.rcSrvBound = "true";
        chk.addEventListener("change", () => setTimeout(syncOnlineStatusOnly, 30));
      }
    });

    const form = document.getElementById("profileForm") || document.getElementById("view-profile");
    if (form && !form.dataset.callingSyncBound) {
      form.dataset.callingSyncBound = "true";
      form.addEventListener("input", syncDatingAndAutoFetch);
      form.addEventListener("change", syncDatingAndAutoFetch);
    }

    const saveBtn = document.getElementById("saveProfile") || document.getElementById("save Profile");
    if (saveBtn && !saveBtn.dataset.callingSyncBound) {
      saveBtn.dataset.callingSyncBound = "true";
      saveBtn.addEventListener("click", () => setTimeout(syncDatingAndAutoFetch, 40));
    }

    document.addEventListener("click", (e) => {
      if (
        e.target.closest(
          ".plan-demo, [data-plan], [data-demo='Free plan selected'], #rcActivateBoostBtn, .spend, [data-view='dashboard'], [data-go='dashboard'], [data-view='discover'], [data-go='discover'], [data-view='provider'], [data-go='provider']"
        )
      ) {
        setTimeout(() => {
          syncDatingAndAutoFetch();
          syncOnlineStatusOnly();
        }, 60);
      }
    });

    if (!window.__rcAudio10sSyncTimer) {
      window.__rcAudio10sSyncTimer = setInterval(() => {
        if (!isProviderOnlineMode()) {
          audioCycleStep = 0;
          videoCycleStep = 0;
          return;
        }
        if (isCallingBoostActive() && !isRotationPaused()) {
          audioCycleStep += 1;
          videoCycleStep += 1;
          renderCallingCardsWithSync();
        }
      }, 10000);
    }
  }

  window.syncCallingCards = () => renderCallingCardsWithSync();

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      bindCallingSyncListeners();
      runAutoFetchSafely();
      if (typeof renderDashboard === "function") renderDashboard();
      setTimeout(() => renderCallingCardsWithSync(DEFAULT_AUDIO_CARDS), 120);
    });
  } else {
    bindCallingSyncListeners();
    runAutoFetchSafely();
    if (typeof renderDashboard === "function") renderDashboard();
    setTimeout(() => renderCallingCardsWithSync(DEFAULT_AUDIO_CARDS), 120);
  }
})();









(() => {
  "use strict";
/*=== ye discover btn card me profile bharne par auto fetch karta hai===*/

  const STORAGE_KEYS = {
    profile: "rc_final_profile_v1",
    likes: "rc_final_likes_v1",
    matches: "rc_final_matches_v1"
  };

  if (!document.getElementById("rcFinalCleanStyle")) {
    const style = document.createElement("style");
    style.id = "rcFinalCleanStyle";
    style.textContent = `
      #discoverCard .hero-art.has-photo::before {
        background: linear-gradient(0deg, rgba(16, 10, 22, 0.78) 0%, rgba(16, 10, 22, 0.10) 45%, transparent 100%) !important;
      }
      #discoverCard .hero-info h2 {
        margin: 0 !important;
        font-size: 28px !important;
        font-weight: 850 !important;
        line-height: 1.2 !important;
        text-shadow: 0 2px 8px rgba(0, 0, 0, 0.45);
      }
      .rc-below-meta {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin-bottom: 10px;
        font-size: 12px;
        font-weight: 700;
      }
      .rc-meta-chip {
        background: #fff3f6;
        color: #b80f49;
        border: 1px solid #ffd4df;
        padding: 4px 10px;
        border-radius: 999px;
      }
    `;
    document.head.appendChild(style);
  }

  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function saveJson(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch (e) {
      console.warn("Storage error:", e);
    }
  }

  function getUid(person) {
    if (!person) return "";
    if (person.id) return String(person.id).trim().toLowerCase();
    return `${String(person.name || "").trim().toLowerCase()}_${String(person.age || "").trim()}_${String(person.city || "").trim().toLowerCase()}`;
  }

  function getSlot1Photo() {
    const slot1 = document.getElementById("photoSlot1");
    if (!slot1) return "";
    const img = slot1.querySelector("img");
    if (!img) return "";
    const src = (img.currentSrc || img.src || "").trim();
    if (!src || src.includes("placehold.co")) return "";
    return src;
  }

  function getSelection(keys) {
    if (typeof profileSelections === "undefined" || !profileSelections) return "";
    const norm = s => String(s).toLowerCase().replace(/[.…]/g, "").replace(/\s+/g, " ").trim();
    const all = Object.keys(profileSelections);
    for (const target of keys) {
      const found = all.find(k => norm(k) === norm(target));
      if (found !== undefined) {
        const val = profileSelections[found];
        if (Array.isArray(val) && val.length) return val.join(", ");
        if (typeof val === "string" && val.trim()) return val.trim();
      }
    }
    return "";
  }

  function getPlanBadgeChip(person) {
    const planRaw = String(
      person?.plan ||
      (person?.isVip ? "vip" : "") ||
      window.profileSchema?.plan ||
      (window.profileSchema?.isVip ? "vip" : "") ||
      localStorage.getItem("rc_demo_plan") ||
      ""
    ).toLowerCase().trim();

    if (planRaw === "vip") {
      return `<span class="rc-meta-chip" style="background:#ffbe3b;color:#3b2300;border-color:#eab308;">VIP</span>`;
    }
    if (planRaw === "gold") {
      return `<span class="rc-meta-chip" style="background:#fff0c2;color:#7a4b00;border-color:#f3cb69;">GOLD</span>`;
    }
    return "";
  }

  function buildUserProfile() {
    const saved = loadJson(STORAGE_KEYS.profile, null) || {};
    const nameVal = (document.getElementById("profileName")?.value || "").trim();
    const ageVal = Number(document.getElementById("profileAge")?.value);
    const cityVal = (document.getElementById("profileCity")?.value || "").trim();
    const bioVal = (document.getElementById("profileBio")?.value || "").trim();
    const genderVal = (document.getElementById("profileGender")?.value || "").trim();
    const intentVal = (document.getElementById("profileIntent")?.value || "").trim();

    const name = nameVal || saved.name || "Chilli";
    const age = ageVal || Number(saved.age) || 25;
    const city = cityVal || saved.city || "";
    const bio = bioVal || saved.bio || "Good conversations, great food, and little adventures.";
    const gender = genderVal || saved.gender || "";
    const intent = intentVal || saved.intent || "";

    const rawTags = (document.getElementById("profileInterests")?.value || "").trim();
    let tags = rawTags ? rawTags.split(",").map(t => t.trim()).filter(Boolean) : [];
    if (!tags.length) {
      const selTags = getSelection(["Interests", "Interest"]);
      if (selTags) tags = selTags.split(",").map(t => t.trim()).filter(Boolean);
    }
    if (!tags.length && Array.isArray(saved.tags) && saved.tags.length) tags = saved.tags;
    if (!tags.length) tags = ["Travel", "Music"];

    const livePhoto = getSlot1Photo();
    const photo = livePhoto || saved.photo || "";

    return {
      id: "my-profile",
      name,
      age,
      city,
      bio,
      gender,
      intent,
      tags: tags.slice(0, 4),
      photo,
      verified: true,
      color: saved.color || "linear-gradient(145deg,#ff3157,#b5002b 60%,#3a1020)"
    };
  }

  function restoreFormInputs() {
    const saved = loadJson(STORAGE_KEYS.profile, null);
    if (!saved) return;

    const fields = [
      ["profileName", saved.name],
      ["profileAge", saved.age],
      ["profileCity", saved.city],
      ["profileBio", saved.bio],
      ["profileGender", saved.gender],
      ["profileIntent", saved.intent],
      ["profileInterests", Array.isArray(saved.tags) ? saved.tags.join(", ") : ""]
    ];

    fields.forEach(([id, value]) => {
      const el = document.getElementById(id);
      if (el && value !== undefined && value !== null && String(value) !== "") {
        el.value = value;
      }
    });

    if (saved.photo) {
      const slot1 = document.getElementById("photoSlot1");
      if (slot1 && !slot1.querySelector("img")) {
        const img = document.createElement("img");
        img.src = saved.photo;
        img.alt = "Profile photo 1";
        img.style.cssText = "width:100%;height:125px;object-fit:cover;display:block;";
        slot1.insertBefore(img, slot1.firstChild);
        slot1.classList.add("profile-photo-main");
      }
      if (typeof updateHeaderProfilePhoto === "function") {
        updateHeaderProfilePhoto(saved.photo);
      }
    }
  }

  function getCardsPool() {
    const base = Array.isArray(profiles) ? profiles.filter(p => p.id !== "my-profile") : [];
    const me = buildUserProfile();
    return [me, ...base];
  }

  function syncStateLists() {
    const me = buildUserProfile();
    saveJson(STORAGE_KEYS.profile, me);

    const defaultLikes = Array.isArray(profiles) ? [profiles[1], profiles[4]].filter(Boolean) : [];
    const defaultMatches = Array.isArray(profiles) ? [profiles[0], profiles[2]].filter(Boolean) : [];

    const hasLikes = localStorage.getItem(STORAGE_KEYS.likes) !== null;
    const hasMatches = localStorage.getItem(STORAGE_KEYS.matches) !== null;

    let likesList = hasLikes ? loadJson(STORAGE_KEYS.likes, []) : defaultLikes;
    let matchesList = hasMatches ? loadJson(STORAGE_KEYS.matches, []) : defaultMatches;

    // Agar my-profile pehle se list mein maujood hai, toh uska data fresh karo (par agar cut kar diya tha toh jabardasti mat jodo)
    likesList = likesList.map(item => (getUid(item) === "my-profile" ? { ...item, ...me } : item));
    matchesList = matchesList.map(item => (getUid(item) === "my-profile" ? { ...item, ...me } : item));

    window.likes = likesList;
    window.matches = matchesList;
    saveJson(STORAGE_KEYS.likes, likesList);
    saveJson(STORAGE_KEYS.matches, matchesList);
  }

  function handleLikeProfile(person) {
    if (!person) return;
    const freshMe = buildUserProfile();
    saveJson(STORAGE_KEYS.profile, freshMe);

    const target = getUid(person) === "my-profile" ? { ...freshMe } : { ...person };
    syncStateLists();

    const uid = getUid(target);
    const existingIdx = window.likes.findIndex(item => getUid(item) === uid);

    if (existingIdx !== -1) {
      window.likes.splice(existingIdx, 1);
      window.likes.unshift(target);
      saveJson(STORAGE_KEYS.likes, window.likes);
      window.renderConnections();
      if (typeof toast === "function") toast(`Updated ${target.name} in Likes ❤️`);
      return;
    }

    // Cut karne ke baad dobara Like dabane par hamesha wapas Likes & Matches mein judega
    window.likes.unshift(target);
    saveJson(STORAGE_KEYS.likes, window.likes);

    if (typeof window.rcAddNotification === "function") {
      try {
        window.rcAddNotification({
          type: "like",
          name: target.name || "Member",
          age: target.age || 25,
          photo: target.photo || ""
        });
      } catch (_) {}
    }

    window.renderConnections();
    if (typeof toast === "function") toast(`Liked ${target.name} ❤️`);
  }

  function handleDeleteCard(uid, kind) {
    syncStateLists();
    if (kind === "match") {
      const idx = window.matches.findIndex(item => getUid(item) === uid);
      if (idx !== -1) {
        const removed = window.matches.splice(idx, 1)[0];
        saveJson(STORAGE_KEYS.matches, window.matches);
        if (typeof toast === "function") toast(`Deleted ${removed.name || "match"}`);
      }
    } else {
      const idx = window.likes.findIndex(item => getUid(item) === uid);
      if (idx !== -1) {
        const removed = window.likes.splice(idx, 1)[0];
        saveJson(STORAGE_KEYS.likes, window.likes);
        if (typeof toast === "function") toast(`Deleted ${removed.name || "like"}`);
      }
    }
    window.renderConnections();
  }

  window.bindCards = function (root) {
    if (!root) return;

    root.querySelectorAll("[data-pass]").forEach(btn => {
      btn.onclick = () => {
        const card = btn.closest(".person");
        const uid = card?.dataset.profileId || "";
        const kind = card?.dataset.cardKind || "";
        if (kind === "like" || kind === "match") {
          handleDeleteCard(uid, kind);
          return;
        }
        if (card) card.style.display = "none";
        if (typeof toast === "function") toast(`Passed on ${btn.dataset.pass} (demo)`);
      };
    });

    root.querySelectorAll("[data-like]").forEach(btn => {
      btn.onclick = () => {
        const pool = getCardsPool();
        const card = btn.closest(".person");
        const uid = card?.dataset.profileId || "";
        const likeName = String(btn.dataset.like || "").trim().toLowerCase();
        const me = pool[0]; // hamesha my-profile

        let person =
          pool.find(p => getUid(p) === uid) ||
          pool.find(p => String(p.name || "").trim().toLowerCase() === likeName);

        // Agar card par user ka apna naam ya "my-profile" hai toh fresh `me` lo
        if (uid === "my-profile" || (me && likeName === String(me.name || "").trim().toLowerCase())) {
          person = me;
        }

        if (person) handleLikeProfile(person);
      };
    });

    root.querySelectorAll("[data-message]").forEach(btn => {
      btn.onclick = () => {
        const pool = getCardsPool();
        const card = btn.closest(".person");
        const uid = card?.dataset.profileId || "";
        const person =
          pool.find(p => getUid(p) === uid) ||
          pool.find(p => String(p.name || "").toLowerCase() === String(btn.dataset.message || "").toLowerCase());
        if (typeof openChatWindow === "function") {
          openChatWindow(btn.dataset.message, person ? person.age : "", "online", person ? person.id : "");
        }
      };
    });
  };

  // Dashboard grid (#dashboardPeople) mein bhi apna fresh card + baaki 6 cards render karo
  function renderDashboardCards() {
    const dashGrid = document.getElementById("dashboardPeople");
    if (!dashGrid || typeof personCard !== "function") return;
    const pool = getCardsPool();
    dashGrid.innerHTML = pool.map(p => {
      const uid = getUid(p);
      const html = personCard(p, "discover");
      return html.replace('class="person"', `class="person" data-profile-id="${uid}" data-card-kind="dashboard"`);
    }).join("");
    window.bindCards(dashGrid);
  }

  window.renderDiscover = function () {
    const box = document.getElementById("discoverCard");
    if (!box) return;

    const list = getCardsPool();
    if (!list.length) return;

    if (typeof currentIndex !== "number" || currentIndex < 0) currentIndex = 0;
    const p = list[currentIndex % list.length];
    const hasPhoto = Boolean(p.photo);
    const bgStyle = hasPhoto
      ? `background: url('${p.photo}') center/cover no-repeat;`
      : `background:${p.color || "linear-gradient(145deg,#f4b5c2,#c33b64 55%,#4b1a35)"};`;

    const planChip = getPlanBadgeChip(p);
    const chips = [];
    if (p.city) chips.push(`<span class="rc-meta-chip">📍 ${p.city}</span>`);
    if (p.gender && p.gender !== "Choose gender" && p.gender !== "Prefer not to say") {
      chips.push(`<span class="rc-meta-chip">${p.gender}</span>`);
    }
    if (p.intent) chips.push(`<span class="rc-meta-chip">💘 ${p.intent}</span>`);

    box.innerHTML = `
      <div class="hero-art ${hasPhoto ? "has-photo" : ""}" style="${bgStyle}">
        ${hasPhoto ? "" : '<div class="silhouette"></div>'}
        ${p.verified ? '<span class="verified">✓</span>' : ""}
        <div class="hero-info">
          <h2>${p.name || "Member"}${p.age ? `, ${p.age}` : ""} ${p.verified ? "✓" : ""}</h2>
        </div>
      </div>
      <div class="hero-bio">
        ${(planChip || chips.length) ? `<div class="rc-below-meta">${planChip}${chips.join("")}</div>` : ""}
        <p>${p.bio || ""}</p>
        <div class="tags">
          ${(p.tags || []).map(t => `<span class="tag">${t}</span>`).join("")}
        </div>
      </div>
      <div class="swipe-actions">
        <button class="pass" id="passCurrent" aria-label="Pass">×</button>
        <button class="star" id="superCurrent" aria-label="Super like">★</button>
        <button class="like" id="likeCurrent" aria-label="Like">♥</button>
      </div>
    `;

    document.getElementById("passCurrent").onclick = () => {
      currentIndex++;
      window.renderDiscover();
      if (typeof toast === "function") toast("Next profile (demo)");
    };

    document.getElementById("likeCurrent").onclick = () => {
      const freshList = getCardsPool();
      const picked = freshList[currentIndex % freshList.length];
      handleLikeProfile(picked);
      currentIndex++;
      window.renderDiscover();
    };

    document.getElementById("superCurrent").onclick = () => {
      const freshList = getCardsPool();
      const picked = freshList[currentIndex % freshList.length];
      if (typeof spendCoins === "function" && spendCoins(25, "Super Like")) {
        handleLikeProfile(picked);
        currentIndex++;
        window.renderDiscover();
        if (typeof toast === "function") toast(`Super Like sent to ${picked.name} ⭐`);
      }
    };
  };

  window.renderConnections = function () {
    syncStateLists();
    const mg = document.getElementById("matchesGrid");
    const lg = document.getElementById("likesGrid");
    const countEl = document.getElementById("matchCount");

    if (mg) {
      mg.innerHTML = window.matches.length
        ? window.matches.map(p => {
            const uid = getUid(p);
            const html = typeof personCard === "function" ? personCard(p, "match") : "";
            return html.replace('class="person"', `class="person" data-profile-id="${uid}" data-card-kind="match"`);
          }).join("")
        : '<div class="empty">No matches yet.</div>';
    }

    if (lg) {
      lg.innerHTML = window.likes.length
        ? window.likes.map(p => {
            const uid = getUid(p);
            const html = typeof personCard === "function" ? personCard(p, "like") : "";
            return html.replace('class="person"', `class="person" data-profile-id="${uid}" data-card-kind="like"`);
          }).join("")
        : '<div class="empty">No likes yet. Like profiles in Discover or Dashboard.</div>';
    }

    if (mg) window.bindCards(mg);
    if (lg) window.bindCards(lg);
    if (countEl) countEl.textContent = `${window.matches.length} demo matches · ${window.likes.length} likes`;
  };

  function bootAll() {
    const me = buildUserProfile();
    saveJson(STORAGE_KEYS.profile, me);
    if (me.photo && typeof updateHeaderProfilePhoto === "function") {
      updateHeaderProfilePhoto(me.photo);
    }
    syncStateLists();
    renderDashboardCards();
    window.renderDiscover();
    window.renderConnections();
  }

  document.addEventListener("DOMContentLoaded", () => {
    restoreFormInputs();
    bootAll();

    const triggerProfileSync = () => {
      setTimeout(() => {
        currentIndex = 0;
        bootAll();
      }, 120);
      setTimeout(() => {
        bootAll();
      }, 320);
    };

    document.getElementById("saveProfile")?.addEventListener("click", triggerProfileSync);
    document.querySelectorAll("form").forEach(form => {
      form.addEventListener("submit", triggerProfileSync);
    });

    const slot1 = document.getElementById("photoSlot1");
    if (slot1 && typeof MutationObserver !== "undefined") {
      const obs = new MutationObserver(() => {
        setTimeout(bootAll, 140);
      });
      obs.observe(slot1, { childList: true, subtree: true, attributes: true, attributeFilter: ["src"] });
    }

    document.getElementById("photo1")?.addEventListener("change", () => {
      setTimeout(bootAll, 220);
    });

    ["profileName", "profileAge", "profileCity", "profileBio", "profileInterests", "profileGender", "profileIntent"].forEach(id => {
      const el = document.getElementById(id);
      el?.addEventListener("input", () => setTimeout(bootAll, 80));
      el?.addEventListener("change", () => setTimeout(bootAll, 80));
    });

    document.querySelectorAll('[data-view="dashboard"], [data-go="dashboard"]').forEach(btn => {
      btn.addEventListener("click", () => setTimeout(renderDashboardCards, 60));
    });

    document.querySelectorAll('[data-view="discover"], [data-go="discover"]').forEach(btn => {
      btn.addEventListener("click", () => setTimeout(() => window.renderDiscover(), 60));
    });

    document.querySelectorAll('[data-view="likes"], [data-go="likes"]').forEach(btn => {
      btn.addEventListener("click", () => setTimeout(() => window.renderConnections(), 60));
    });
  });
})();

