(() => {
  "use strict";
//----Redchilli final locking billing chlli conin & premium club rezorpay setup--//
  //-- const RAZORPAY_KEY_ID = "rzp_test_UCgvPiFf19OmvI";
  const CURRENCY_KEY = "rc_selected_currency_v1";
  const WALLET_COINS_KEY = "rc_wallet_coins_v1";
  const TX_HISTORY_KEY = "rc_payment_tx_history_v1";

  const STUDIO_PLAN_KEY = "rc_demo_plan"; // "Free" | "Gold" | "VIP"
  const ADMIN_PLANS_KEY = "rc_admin_premium_plans_v1";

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
    if (currentCurrency === "USD") {
      return "$" + toUSD(inrVal).toFixed(2);
    }
    return "₹" + Math.round(Number(inrVal));
  }

  function getRazorpaySubunits(inrVal) {
    if (currentCurrency === "USD") {
      return Math.round(toUSD(inrVal) * 100);
    }
    return Math.round(Number(inrVal) * 100);
  }

  function extractBaseINRFromCard(cardEl, priceElement, fallbackINR) {
    if (!cardEl) return fallbackINR;
    const currentText = (priceElement?.textContent || "");
    const freshMatch = currentText.match(/₹\s*(\d+(?:\.\d+)?)/);
    if (freshMatch) {
      const freshINR = Number(freshMatch[1]);
      cardEl.dataset.rcBaseInr = String(freshINR);
      return freshINR;
    }
    if (cardEl.dataset.rcBaseInr && !Number.isNaN(Number(cardEl.dataset.rcBaseInr))) {
      return Number(cardEl.dataset.rcBaseInr);
    }
    const rawText = (cardEl.textContent || "");
    const match = rawText.match(/₹\s*(\d+(?:\.\d+)?)/);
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

    // 2. Premium Club कार्ड्स (केवल Gold और VIP — Free जैसा है वैसा ही रहेगा)
    const activeStudioPlan = localStorage.getItem(STUDIO_PLAN_KEY) || "Free";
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
      const customPlanTitle = (h3El?.textContent || adminInfo.name).trim() || adminInfo.name;
      const baseINR = adminInfo.price;

      if (card) card.dataset.rcBaseInr = String(baseINR);
      const displayStr = formatDisplayPrice(baseINR);

      if (coinsDiv) {
        coinsDiv.innerHTML = `${displayStr} <span style="font-size:11px;color:#777">/ month*</span>`;
      }

      if (btn.disabled || btn.dataset.rcPlanStatus === "Inactive") return;

      if (activeStudioPlan === planKey) {
        btn.textContent = `✓ Active ${customPlanTitle} Plan`;
        btn.className = "btn-red plan-demo";
      } else {
        btn.textContent = `Upgrade ${customPlanTitle} · ${displayStr}`;
        btn.className = "btn-outline plan-demo";
      }
    });
  }

  function activatePaidPlanAcrossEntireApp(exactPlanKey) {
    const isVip = exactPlanKey === "VIP";
    const lowerPlan = isVip ? "vip" : "gold";

    localStorage.setItem(STUDIO_PLAN_KEY, exactPlanKey);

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

    if (typeof window.showMyProfileOnDashboardCard === "function") {
      window.showMyProfileOnDashboardCard();
    }
    if (typeof window.renderDiscover === "function") {
      window.renderDiscover();
    }
    if (typeof window.syncCallingCards === "function") {
      window.syncCallingCards();
    }

    setTimeout(syncLiveCardsWithCurrency, 60);
  }

  function restoreSavedWalletAndPlan() {
    const savedCoins = localStorage.getItem(WALLET_COINS_KEY);
    if (savedCoins !== null && !Number.isNaN(Number(savedCoins))) {
      window.coins = Number(savedCoins);
      try { if (typeof coins !== "undefined") coins = Number(savedCoins); } catch (e) {}
      ["#coinTop", "#coinStat", "#walletBalance"].forEach(sel => {
        const el = document.querySelector(sel);
        if (el) el.textContent = savedCoins;
      });
    }

    const savedTx = JSON.parse(localStorage.getItem(TX_HISTORY_KEY) || "null");
    if (Array.isArray(savedTx) && typeof transactions !== "undefined" && Array.isArray(transactions)) {
      transactions.splice(0, transactions.length, ...savedTx);
      if (typeof renderTransactions === "function") renderTransactions();
    }

    const savedPlan = localStorage.getItem(STUDIO_PLAN_KEY);
    if (savedPlan === "Gold" || savedPlan === "VIP") {
      activatePaidPlanAcrossEntireApp(savedPlan);
    }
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
      if (welcome && welcome.nextSibling) {
        view.insertBefore(bar, welcome.nextSibling);
      } else {
        view.prepend(bar);
      }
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

  function launchRazorpayCheckout({ title, amountINR, onPaid }) {
    if (typeof Razorpay === "undefined") {
      alert("Razorpay SDK लोड नहीं हुआ है। कृपया पेज रीलोड करें।");
      return;
    }

    const userName = document.getElementById("profileName")?.value?.trim() || "Red Chilli Member";
    const userEmail = document.getElementById("profileEmail")?.value?.trim() || "member@redchilli.app";
    const userPhone = (document.getElementById("profilePhone")?.value || "").replace(/\D/g, "").slice(-10) || "9999999999";

    const options = {
      key: RAZORPAY_KEY_ID,
      amount: getRazorpaySubunits(amountINR),
      currency: currentCurrency,
      name: "RED CHILLI",
      description: title,
      prefill: {
        name: userName,
        email: userEmail,
        contact: userPhone
      },
      theme: {
        color: "#f21d46"
      },
      handler: function (response) {
        onPaid(response);
      }
    };

    const rzp = new Razorpay(options);
    rzp.on("payment.failed", function (resp) {
      const reason = resp?.error?.description || "Payment cancelled or failed.";
      if (typeof window.toast === "function") window.toast("❌ " + reason);
    });
    rzp.open();
  }

  document.addEventListener("click", (e) => {
    // सुरक्षा गार्ड: अगर Gold/VIP पेमेंट हो चुका है, तो गलती से "Switch to Free" दबने पर पेड प्लान रीसेट न हो
    const freeBtn = e.target.closest("#view-premium .packages .package button[data-demo]");
    if (freeBtn) {
      const currentActive = localStorage.getItem(STUDIO_PLAN_KEY) || "Free";
      if (currentActive === "Gold" || currentActive === "VIP") {
        e.preventDefault();
        e.stopImmediatePropagation();
        const activeLabel = getAdminPlanDetails(currentActive === "VIP").name;
        if (typeof window.toast === "function") {
          window.toast(`✨ Your ${activeLabel} plan is currently active (the Free tier is included by default)।`);
        }
      }
      return;
    }

    // A) Chilli Coins Purchase
    const coinBtn = e.target.closest("#view-coins .buy-coins");
    if (coinBtn) {
      if (coinBtn.disabled) return;
      e.preventDefault();
      e.stopImmediatePropagation();

      const card = coinBtn.closest(".package");
      const pEl = card?.querySelector("p");
      const baseINR = extractBaseINRFromCard(card, pEl, 29);

      const liveTitle = (card?.querySelector("h3")?.textContent || "Chilli Coins Pack").trim();
      const coinsText = (card?.querySelector(".coins")?.textContent || coinBtn.dataset.coins || "100");
      const coinsMatch = coinsText.match(/(\d+)/);
      const liveCoins = coinsMatch ? Number(coinsMatch[1]) : 100;

      launchRazorpayCheckout({
        title: `${liveTitle} (${liveCoins} Coins)`,
        amountINR: baseINR,
        onPaid: (resp) => {
          const current = Number(localStorage.getItem(WALLET_COINS_KEY) ?? (typeof coins === "number" ? coins : 100));
          const updated = current + liveCoins;
          localStorage.setItem(WALLET_COINS_KEY, String(updated));
          try { coins = updated; } catch (err) {}

          if (typeof transactions !== "undefined" && Array.isArray(transactions)) {
            transactions.unshift({
              activity: `${liveTitle}: +${liveCoins} Coins (${resp.razorpay_payment_id})`,
              change: "+" + liveCoins,
              balance: updated,
              type: "Paid (" + currentCurrency + ")"
            });
            localStorage.setItem(TX_HISTORY_KEY, JSON.stringify(transactions));
          }

          if (typeof updateCoins === "function") {
            updateCoins();
          } else {
            ["#coinTop", "#coinStat", "#walletBalance"].forEach(sel => {
              const el = document.querySelector(sel);
              if (el) el.textContent = String(updated);
            });
          }

          if (typeof window.toast === "function") {
            window.toast(`✅ Payment Successful! +${liveCoins} Chilli Coins added.`);
          }
        }
      });
      return;
    }

    // B) Premium Club (Gold / VIP) Purchase — स्मार्ट अपग्रेड गार्ड + Admin नाम सिंक
    const planBtn = e.target.closest("#view-premium .packages .package button[data-plan]");
    if (planBtn) {
      if (planBtn.dataset.rcBypassRazorpay === "1") {
        return;
      }

      if (planBtn.disabled || planBtn.dataset.rcPlanStatus === "Inactive") return;

      e.preventDefault();
      e.stopImmediatePropagation();

      const planRaw = (planBtn.getAttribute("data-plan") || "").trim();
      const isVip = /vip/i.test(planRaw);
      const exactPlanKey = isVip ? "VIP" : "Gold";
      const currentActive = localStorage.getItem(STUDIO_PLAN_KEY) || "Free";

      const adminInfo = getAdminPlanDetails(isVip);
      const card = planBtn.closest(".package");
      const customPlanTitle = (card?.querySelector("h3")?.textContent || adminInfo.name).trim() || adminInfo.name;

      // 1. अगर यही प्लान पहले से एक्टिव है, तो दोबारा Razorpay न खोलें
      if (currentActive === exactPlanKey) {
        if (typeof window.toast === "function") {
          window.toast(`👑 Your ${customPlanTitle} plan is already active!`);
        }
        return;
      }

      // 2. अगर यूज़र पहले से सबसे ऊँचे VIP प्लान पर है और नीचे वाले GOLD पर टैप करे
      if (currentActive === "VIP" && exactPlanKey === "Gold") {
        const vipTitle = getAdminPlanDetails(true).name;
        if (typeof window.toast === "function") {
          window.toast(`✨ You are already on the top ${vipTitle} plan, which includes all ${customPlanTitle} features.`);

        }
        return;
      }

      const bonusCoins = isVip ? 300 : 100;
      const baseINR = adminInfo.price;

      launchRazorpayCheckout({
        title: `RED CHILLI ${customPlanTitle} Membership (1 Month)`,
        amountINR: baseINR,
        onPaid: (resp) => {
          const current = Number(localStorage.getItem(WALLET_COINS_KEY) ?? (typeof coins === "number" ? coins : 100));
          const updated = current + bonusCoins;
          localStorage.setItem(WALLET_COINS_KEY, String(updated));
          try { coins = updated; } catch (err) {}

          if (typeof transactions !== "undefined" && Array.isArray(transactions)) {
            transactions.unshift({
              activity: `${customPlanTitle} Club + ${bonusCoins} Bonus Coins (${resp.razorpay_payment_id})`,
              change: "+" + bonusCoins,
              balance: updated,
              type: customPlanTitle
            });
            localStorage.setItem(TX_HISTORY_KEY, JSON.stringify(transactions));
          }

          if (typeof updateCoins === "function") updateCoins();

          activatePaidPlanAcrossEntireApp(exactPlanKey);

          if (typeof window.toast === "function") {
            window.toast(`👑 Welcome to RED CHILLI ${customPlanTitle}! +${bonusCoins} Bonus Coins added.`);
          }
        }
      });
    }
  }, true);

  function initRedChilliBilling() {
    injectCurrencyToggleBars();
    restoreSavedWalletAndPlan();
    setTimeout(syncLiveCardsWithCurrency, 180);
    setTimeout(syncLiveCardsWithCurrency, 700);

    document.addEventListener("click", (e) => {
      if (e.target.closest("[data-view='coins'], [data-view='premium'], #rcPlanSaveBtn")) {
        setTimeout(syncLiveCardsWithCurrency, 90);
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initRedChilliBilling);
  } else {
    initRedChilliBilling();
  }
})();




