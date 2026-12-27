(() => {
  "use strict";
  // ---- RedChilli Live Billing: Direct Razorpay + Firebase Firestore ----
  const RAZORPAY_KEY_ID = "rzp_test_UCgvPiFf19OmvI";
  const CURRENCY_KEY = "rc_selected_currency_v1";
  const ADMIN_PLANS_KEY = "rc_admin_premium_plans_v1";

  const auth = firebase.auth();
  const db = firebase.firestore();

  let currentUser = null;
  let userState = {
    coins: 0,
    plan: "Free", // "Free" | "Gold" | "VIP"
    vipThemeOn: false,
    customAccent: "none",
    customTag: "",
    boostEndAt: 0
  };
  let unsubscribeUser = null;

  function detectCurrency() {
    const saved = localStorage.getItem(CURRENCY_KEY);
    if (saved === "INR" || saved === "USD") return saved;
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
      if (/kolkata|calcutta|delhi|mumbai|india/i.test(tz)) return "INR";
    } catch (e) {}
    return "INR";
  }

  let currentCurrency = detectCurrency();

  window.setRedChilliCurrency = function (curr) {
    if (curr !== "INR" && curr !== "USD") return;
    currentCurrency = curr;
    localStorage.setItem(CURRENCY_KEY, curr);
    syncLiveCardsWithCurrency();
    if (typeof window.toast === "function") {
      window.toast(`Currency switched to ${curr === "INR" ? "₹ INR (India)" : "$ USD (International)"}`);
    }
  };

  function toUSD(inrVal) {
    return Number(Math.max(0.99, (Number(inrVal) / 30)).toFixed(2));
  }
  function formatDisplayPrice(inrVal) {
    return currentCurrency === "USD" ? "$" + toUSD(inrVal).toFixed(2) : "₹" + Math.round(Number(inrVal));
  }
  function getRazorpaySubunits(inrVal) {
    return currentCurrency === "USD" ? Math.round(toUSD(inrVal) * 100) : Math.round(Number(inrVal) * 100);
  }

  function extractBaseINRFromCard(cardEl, priceElement, fallbackINR) {
    if (!cardEl) return fallbackINR;
    const freshMatch = (priceElement?.textContent || "").match(/₹\s*(\d+(?:\.\d+)?)/);
    if (freshMatch) {
      const val = Number(freshMatch[1]);
      cardEl.dataset.rcBaseInr = String(val);
      return val;
    }
    if (cardEl.dataset.rcBaseInr && !Number.isNaN(Number(cardEl.dataset.rcBaseInr))) {
      return Number(cardEl.dataset.rcBaseInr);
    }
    const match = (cardEl.textContent || "").match(/₹\s*(\d+(?:\.\d+)?)/);
    const detected = match ? Number(match[1]) : fallbackINR;
    cardEl.dataset.rcBaseInr = String(detected);
    return detected;
  }

  function getAdminPlanDetails(isVip) {
    const fallbackName = isVip ? "VIP" : "GOLD";
    const fallbackPrice = isVip ? 599 : 299;
    try {
      const list = JSON.parse(localStorage.getItem(ADMIN_PLANS_KEY) || "null");
      if (Array.isArray(list)) {
        const targetId = isVip ? "PLAN-VIP" : "PLAN-GOLD";
        const found =
          list.find(p => String(p.id || "").toUpperCase() === targetId) ||
          list.find(p => (isVip ? /vip/i.test(p.name) : !/vip|free/i.test(p.name)));
        if (found) {
          return {
            name: String(found.name || fallbackName).trim().toUpperCase(),
            price: Number(found.price) > 0 ? Number(found.price) : fallbackPrice
          };
        }
      }
    } catch (_) {}
    return { name: fallbackName, price: fallbackPrice };
  }

  function applyUserStateToUI() {
    window.coins = Number(userState.coins || 0);
    try { if (typeof coins !== "undefined") coins = window.coins; } catch (e) {}

    ["#coinTop", "#coinStat", "#walletBalance"].forEach(sel => {
      const el = document.querySelector(sel);
      if (el) el.textContent = String(window.coins);
    });

    if (typeof profileSchema !== "undefined") {
      profileSchema.plan = (userState.plan || "Free").toLowerCase();
      profileSchema.isVip = userState.plan === "VIP";
    }

    syncLiveCardsWithCurrency();
    if (typeof window.showMyProfileOnDashboardCard === "function") window.showMyProfileOnDashboardCard();
    if (typeof window.renderDiscover === "function") window.renderDiscover();
    if (typeof window.syncCallingCards === "function") window.syncCallingCards();
  }

  function syncLiveCardsWithCurrency() {
    updateCurrencyToggleStyles();

    // 1. Chilli Coins कार्ड्स
    const coinCards = document.querySelectorAll("#view-coins .packages .package");
    const defaultFallbacks = [29, 59, 99];
    coinCards.forEach((card, idx) => {
      const pEl = card.querySelector("p");
      const btn = card.querySelector(".buy-coins");
      if (!btn || btn.disabled) return;
      const baseINR = extractBaseINRFromCard(card, pEl, defaultFallbacks[idx] || 29);
      const displayStr = formatDisplayPrice(baseINR);
      if (pEl) pEl.textContent = `${displayStr} · instant top-up`;
      btn.textContent = `Buy for ${displayStr}`;
    });

    // 2. Premium Club कार्ड्स (Gold & VIP)
    const activePlan = userState.plan || "Free";
    const goldBtn = document.querySelector('#view-premium .packages .package button[data-plan="Gold"]');
    const vipBtn = document.querySelector('#view-premium .packages .package button[data-plan="VIP"]');

    [
      { btn: goldBtn, isVip: false, planKey: "Gold" },
      { btn: vipBtn, isVip: true, planKey: "VIP" }
    ].forEach(({ btn, isVip, planKey }) => {
      if (!btn) return;
      const card = btn.closest(".package");
      const h3El = card?.querySelector("h3");
      const coinsDiv = card?.querySelector(".coins");
      const adminInfo = getAdminPlanDetails(isVip);
      const title = (h3El?.textContent || adminInfo.name).trim() || adminInfo.name;
      const displayStr = formatDisplayPrice(adminInfo.price);

      if (coinsDiv) coinsDiv.innerHTML = `${displayStr} <span style="font-size:11px;color:#777">/ month*</span>`;
      if (btn.disabled || btn.dataset.rcPlanStatus === "Inactive") return;

      if (activePlan === planKey) {
        btn.textContent = `✓ Active ${title} Plan`;
        btn.className = "btn-red plan-demo";
      } else {
        btn.textContent = `Upgrade ${title} · ${displayStr}`;
        btn.className = "btn-outline plan-demo";
      }
    });
  }

  function injectCurrencyToggleBars() {
    ["view-coins", "view-premium"].forEach(viewId => {
      const view = document.getElementById(viewId);
      if (!view || view.querySelector(".rc-curr-bar")) return;
      const bar = document.createElement("div");
      bar.className = "rc-curr-bar";
      bar.style.cssText = "display:flex;align-items:center;justify-content:flex-end;gap:8px;margin-bottom:14px;";
      bar.innerHTML = `
        <span style="font-size:12px;font-weight:700;color:#666;">Region Currency:</span>
        <button type="button" data-rc-curr="INR" style="padding:6px 12px;border-radius:20px;font-size:12px;font-weight:800;border:1px solid #f21d46;cursor:pointer;">🇮🇳 ₹ INR</button>
        <button type="button" data-rc-curr="USD" style="padding:6px 12px;border-radius:20px;font-size:12px;font-weight:800;border:1px solid #ddd;cursor:pointer;">🌍 $ USD</button>
      `;
      bar.querySelectorAll("[data-rc-curr]").forEach(btn => {
        btn.addEventListener("click", () => window.setRedChilliCurrency(btn.dataset.rcCurr));
      });
      const welcome = view.querySelector(".welcome");
      if (welcome && welcome.nextSibling) view.insertBefore(bar, welcome.nextSibling);
      else view.prepend(bar);
    });
  }

  function updateCurrencyToggleStyles() {
    document.querySelectorAll("[data-rc-curr]").forEach(btn => {
      const active = btn.dataset.rcCurr === currentCurrency;
      btn.style.background = active ? "#f21d46" : "#ffffff";
      btn.style.color = active ? "#ffffff" : "#333333";
      btn.style.borderColor = active ? "#f21d46" : "#dddddd";
    });
  }

  // ✅ बिना लॉग-इन पॉप-अप के सीधा Razorpay खुलेगा
  function launchRazorpayCheckout({ title, amountINR, onPaid }) {
    if (typeof Razorpay === "undefined") {
      alert("Razorpay SDK लोड नहीं हुआ है। कृपया पेज रीलोड करें।");
      return;
    }
    const activeUser = currentUser || auth.currentUser;
    const rzp = new Razorpay({
      key: RAZORPAY_KEY_ID,
      amount: getRazorpaySubunits(amountINR),
      currency: currentCurrency,
      name: "RED CHILLI",
      description: title,
      prefill: {
        name: activeUser?.displayName || document.getElementById("profileName")?.value?.trim() || "Red Chilli Member",
        email: activeUser?.email || document.getElementById("profileEmail")?.value?.trim() || "member@redchilli.app",
        contact: (document.getElementById("profilePhone")?.value || "").replace(/\D/g, "").slice(-10) || "9999999999"
      },
      theme: { color: "#f21d46" },
      handler: onPaid
    });
    rzp.on("payment.failed", resp => {
      if (typeof window.toast === "function") {
        window.toast("❌ " + (resp?.error?.description || "Payment cancelled or failed."));
      }
    });
    rzp.open();
  }

  auth.onAuthStateChanged(async (user) => {
    if (unsubscribeUser) { unsubscribeUser(); unsubscribeUser = null; }
    currentUser = user;

    if (!user) {
      userState = { coins: 0, plan: "Free", vipThemeOn: false, customAccent: "none", customTag: "", boostEndAt: 0 };
      applyUserStateToUI();
      return;
    }

    const userRef = db.collection("users").doc(user.uid);
    const snap = await userRef.get();
    if (!snap.exists) {
      await userRef.set({
        email: user.email || "",
        coins: 0,
        plan: "Free",
        vipThemeOn: false,
        customAccent: "none",
        customTag: "",
        boostEndAt: 0,
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });
    }

    unsubscribeUser = userRef.onSnapshot(doc => {
      if (doc.exists) {
        const d = doc.data();
        userState = {
          coins: Number(d.coins || 0),
          plan: d.plan || "Free",
          vipThemeOn: Boolean(d.vipThemeOn),
          customAccent: d.customAccent || "none",
          customTag: d.customTag || "",
          boostEndAt: Number(d.boostEndAt || 0)
        };
        applyUserStateToUI();
      }
    });
  });

  document.addEventListener("click", (e) => {
    // Free बटन से पेड प्लान रीसेट न हो
    const freeBtn = e.target.closest("#view-premium .packages .package button[data-demo]");
    if (freeBtn && (userState.plan === "Gold" || userState.plan === "VIP")) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (typeof window.toast === "function") window.toast(`✨ Your ${userState.plan} plan is currently active.`);
      return;
    }

    // A) Chilli Coins Purchase -> सिर्फ़ coins बढ़ेंगे
    const coinBtn = e.target.closest("#view-coins .buy-coins");
    if (coinBtn) {
      if (coinBtn.disabled) return;
      e.preventDefault();
      e.stopImmediatePropagation();

      const card = coinBtn.closest(".package");
      const baseINR = extractBaseINRFromCard(card, card?.querySelector("p"), 29);
      const liveTitle = (card?.querySelector("h3")?.textContent || "Chilli Coins Pack").trim();
      const coinsMatch = (card?.querySelector(".coins")?.textContent || coinBtn.dataset.coins || "100").match(/(\d+)/);
      const liveCoins = coinsMatch ? Number(coinsMatch[1]) : 100;

      launchRazorpayCheckout({
        title: `${liveTitle} (${liveCoins} Coins)`,
        amountINR: baseINR,
        onPaid: async (resp) => {
          const activeUser = currentUser || auth.currentUser;
          if (activeUser) {
            const userRef = db.collection("users").doc(activeUser.uid);
            await userRef.update({
              coins: firebase.firestore.FieldValue.increment(liveCoins)
            });
            await userRef.collection("transactions").add({
              type: "coins",
              title: liveTitle,
              amountCoins: liveCoins,
              paymentId: resp.razorpay_payment_id,
              currency: currentCurrency,
              createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });
          } else {
            userState.coins = Number(userState.coins || 0) + liveCoins;
            applyUserStateToUI();
          }
          if (typeof window.toast === "function") {
            window.toast(`✅ Payment Successful! +${liveCoins} Chilli Coins added.`);
          }
        }
      });
      return;
    }

    // B) Gold / VIP Purchase -> सिर्फ़ plan अपडेट होगा
    const planBtn = e.target.closest("#view-premium .packages .package button[data-plan]");
    if (planBtn) {
      if (planBtn.disabled || planBtn.dataset.rcPlanStatus === "Inactive") return;
      e.preventDefault();
      e.stopImmediatePropagation();

      const isVip = /vip/i.test(planBtn.getAttribute("data-plan") || "");
      const exactPlanKey = isVip ? "VIP" : "Gold";
      const adminInfo = getAdminPlanDetails(isVip);
      const title = (planBtn.closest(".package")?.querySelector("h3")?.textContent || adminInfo.name).trim() || adminInfo.name;

      if (userState.plan === exactPlanKey) {
        if (typeof window.toast === "function") window.toast(`👑 Your ${title} plan is already active!`);
        return;
      }
      if (userState.plan === "VIP" && exactPlanKey === "Gold") {
        if (typeof window.toast === "function") window.toast(`✨ You are already on the top VIP plan.`);
        return;
      }

      launchRazorpayCheckout({
        title: `RED CHILLI ${title} Membership (1 Month)`,
        amountINR: adminInfo.price,
        onPaid: async (resp) => {
          const activeUser = currentUser || auth.currentUser;
          if (activeUser) {
            const userRef = db.collection("users").doc(activeUser.uid);
            await userRef.update({
              plan: exactPlanKey,
              vipThemeOn: exactPlanKey === "VIP"
            });
            await userRef.collection("transactions").add({
              type: "plan",
              plan: exactPlanKey,
              paymentId: resp.razorpay_payment_id,
              currency: currentCurrency,
              createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });
          } else {
            userState.plan = exactPlanKey;
            userState.vipThemeOn = exactPlanKey === "VIP";
            applyUserStateToUI();
          }
          if (typeof window.toast === "function") {
            window.toast(`👑 Welcome to RED CHILLI ${title}! Membership activated.`);
          }
        }
      });
    }
  }, true);

  function initRedChilliBilling() {
    injectCurrencyToggleBars();
    setTimeout(syncLiveCardsWithCurrency, 180);
    document.addEventListener("click", e => {
      if (e.target.closest("[data-view='coins'], [data-view='premium'], #rcPlanSaveBtn")) {
        setTimeout(syncLiveCardsWithCurrency, 90);
      }
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initRedChilliBilling);
  else initRedChilliBilling();
})();
