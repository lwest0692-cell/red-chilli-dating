(() => {
  "use strict";
  // ---- RedChilli Final Billing: 100% Firebase Firestore ----
  const auth = typeof firebase !== "undefined" ? firebase.auth() : null;
  const db = typeof firebase !== "undefined" ? firebase.firestore() : null;

  let currentUser = null;
  let currentCurrency = (() => {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
      if (/kolkata|calcutta|delhi|mumbai|india/i.test(tz)) return "INR";
    } catch (e) {}
    return "INR";
  })();

  let userState = {
    coins: 100,
    plan: "Free", // "Free" | "Gold" | "VIP"
    vipThemeOn: false,
    customAccent: "none",
    customTag: "",
    boostEndAt: 0
  };
  let unsubscribeUser = null;

  window.setRedChilliCurrency = function (curr) {
    if (curr !== "INR" && curr !== "USD") return;
    currentCurrency = curr;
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

  function getPlanDetails(isVip) {
    return {
      name: isVip ? "VIP" : "GOLD",
      price: isVip ? 599 : 299
    };
  }

  function readCurrentVisibleCoins() {
    if (typeof userState.coins === "number" && !Number.isNaN(userState.coins)) {
      return userState.coins;
    }
    const el = document.querySelector("#coinTop, #coinStat, #walletBalance");
    const parsed = el ? parseInt(el.textContent.replace(/\D/g, ""), 10) : NaN;
    if (!Number.isNaN(parsed)) return parsed;
    return 100;
  }

  function setCoinsUI(newBalance) {
    const safeVal = Math.max(0, Number(newBalance) || 0);
    userState.coins = safeVal;
    window.coins = safeVal;
    try { if (typeof coins !== "undefined") coins = safeVal; } catch (e) {}

    ["#coinTop", "#coinStat", "#walletBalance"].forEach(sel => {
      document.querySelectorAll(sel).forEach(el => {
        el.textContent = String(safeVal);
      });
    });

    if (typeof updateCoins === "function") {
      try { updateCoins(); } catch (e) {}
    }

    ["#coinTop", "#coinStat", "#walletBalance"].forEach(sel => {
      document.querySelectorAll(sel).forEach(el => {
        el.textContent = String(safeVal);
      });
    });
  }

  function activatePaidPlanAcrossEntireApp(exactPlanKey) {
    const isVip = exactPlanKey === "VIP";
    const lowerPlan = isVip ? "vip" : "gold";

    userState.plan = exactPlanKey;
    userState.vipThemeOn = isVip;

    if (typeof profileSchema !== "undefined") {
      profileSchema.plan = lowerPlan;
      profileSchema.isVip = isVip;
    }

    const targetBtn = document.querySelector(`#view-premium .packages .package button[data-plan="${exactPlanKey}"]`);
    if (targetBtn) {
      targetBtn.dataset.rcBypassRazorpay = "1";
      targetBtn.click();
      delete targetBtn.dataset.rcBypassRazorpay;
    }

    if (typeof window.showMyProfileOnDashboardCard === "function") window.showMyProfileOnDashboardCard();
    if (typeof window.renderDiscover === "function") window.renderDiscover();
    if (typeof window.syncCallingCards === "function") window.syncCallingCards();

    setTimeout(syncLiveCardsWithCurrency, 60);
  }

  function applyUserStateToUI() {
    setCoinsUI(userState.coins);

    if (userState.plan === "Gold" || userState.plan === "VIP") {
      activatePaidPlanAcrossEntireApp(userState.plan);
    } else {
      if (typeof profileSchema !== "undefined") {
        profileSchema.plan = "free";
        profileSchema.isVip = false;
      }
      if (typeof window.showMyProfileOnDashboardCard === "function") window.showMyProfileOnDashboardCard();
      if (typeof window.renderDiscover === "function") window.renderDiscover();
      if (typeof window.syncCallingCards === "function") window.syncCallingCards();
    }

    syncLiveCardsWithCurrency();
  }

  function syncLiveCardsWithCurrency() {
    updateCurrencyToggleStyles();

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
      const info = getPlanDetails(isVip);
      const title = (h3El?.textContent || info.name).trim() || info.name;
      const displayStr = formatDisplayPrice(info.price);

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

  async function launchRazorpayCheckout({ title, amountINR, onPaid }) {
  if (typeof window.Cashfree !== "function") {
    alert("Cashfree SDK लोड नहीं हुआ है। कृपया पेज रीलोड करें।");
    return;
  }
  const activeUser = currentUser || (auth && auth.currentUser);
  try {
    if (typeof window.toast === "function") window.toast("⏳ Opening Cashfree...");
    const resp = await fetch("/api/create-cashfree-order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        amount: currentCurrency === "USD" ? toUSD(amountINR) : Math.round(Number(amountINR)),
        currency: currentCurrency,
        customerId: activeUser?.uid || "guest_user",
        customerName: activeUser?.displayName || document.getElementById("profileName")?.value?.trim() || "Red Chilli Member",
        customerEmail: activeUser?.email || document.getElementById("profileEmail")?.value?.trim() || "member@redchilli.app",
        customerPhone: (document.getElementById("profilePhone")?.value || "").replace(/\D/g, "").slice(-10) || "9999999999",
        orderNote: title
      })
    });
    const data = await resp.json();
    if (!resp.ok || !data.payment_session_id) throw new Error(data.error || "Order failed");

    const cashfree = window.Cashfree({ mode: data.mode || "sandbox" });
    const result = await cashfree.checkout({
      paymentSessionId: data.payment_session_id,
      redirectTarget: "_modal"
    });

    if (result?.error) {
      if (typeof window.toast === "function") window.toast("❌ " + (result.error.message || "Payment cancelled."));
      return;
    }
    if (result?.paymentDetails) {
      await onPaid({ razorpay_payment_id: data.order_id });
    }
  } catch (err) {
    if (typeof window.toast === "function") window.toast("❌ " + (err.message || "Payment error."));
  }
}


  if (auth && db) {
    auth.onAuthStateChanged(async (user) => {
      if (unsubscribeUser) { unsubscribeUser(); unsubscribeUser = null; }
      currentUser = user;

      if (!user) {
        // !user पर भी डिफ़ॉल्ट 100 ही रखें ताकि ₹29 वाला पैक 100->200 दिखे
        userState = { coins: 100, plan: "Free", vipThemeOn: false, customAccent: "none", customTag: "", boostEndAt: 0 };
        applyUserStateToUI();
        return;
      }

      const userRef = db.collection("users").doc(user.uid);
      const snap = await userRef.get();
      if (!snap.exists) {
        await userRef.set({
          email: user.email || "",
          coins: 100,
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
            coins: Number(d.coins ?? 100),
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
  }

  document.addEventListener("click", (e) => {
    const freeBtn = e.target.closest("#view-premium .packages .package button[data-demo]");
    if (freeBtn && (userState.plan === "Gold" || userState.plan === "VIP")) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (typeof window.toast === "function") window.toast(`✨ Your ${userState.plan} plan is currently active.`);
      return;
    }

    // A) Chilli Coins Purchase -> 100% जुड़ेगा और Firestore में सेव होगा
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
          const newTotal = readCurrentVisibleCoins() + liveCoins;
          setCoinsUI(newTotal);

          const activeUser = currentUser || (auth && auth.currentUser);
          if (activeUser && db) {
            const userRef = db.collection("users").doc(activeUser.uid);
            await userRef.set({
              coins: firebase.firestore.FieldValue.increment(liveCoins)
            }, { merge: true });
            await userRef.collection("transactions").add({
              type: "coins",
              title: liveTitle,
              amountCoins: liveCoins,
              paymentId: resp.razorpay_payment_id,
              currency: currentCurrency,
              createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });
          }

          if (typeof window.toast === "function") {
            window.toast(`✅ Payment Successful! +${liveCoins} Chilli Coins added. Balance: ${newTotal}`);
          }
        }
      });
      return;
    }

    // B) Gold / VIP Purchase -> लॉक सिस्टम तुरंत खुलेगा और Firestore में सेव होगा
    const planBtn = e.target.closest("#view-premium .packages .package button[data-plan]");
    if (planBtn) {
      if (planBtn.dataset.rcBypassRazorpay === "1") {
        return;
      }
      if (planBtn.disabled || planBtn.dataset.rcPlanStatus === "Inactive") return;

      e.preventDefault();
      e.stopImmediatePropagation();

      const isVip = /vip/i.test(planBtn.getAttribute("data-plan") || "");
      const exactPlanKey = isVip ? "VIP" : "Gold";
      const info = getPlanDetails(isVip);
      const title = (planBtn.closest(".package")?.querySelector("h3")?.textContent || info.name).trim() || info.name;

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
        amountINR: info.price,
        onPaid: async (resp) => {
          activatePaidPlanAcrossEntireApp(exactPlanKey);

          const activeUser = currentUser || (auth && auth.currentUser);
          if (activeUser && db) {
            const userRef = db.collection("users").doc(activeUser.uid);
            await userRef.set({
              plan: exactPlanKey,
              vipThemeOn: exactPlanKey === "VIP"
            }, { merge: true });
            await userRef.collection("transactions").add({
              type: "plan",
              plan: exactPlanKey,
              paymentId: resp.razorpay_payment_id,
              currency: currentCurrency,
              createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });
          }

          if (typeof window.toast === "function") {
            window.toast(`👑 Welcome to RED CHILLI ${title}! All features unlocked.`);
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
