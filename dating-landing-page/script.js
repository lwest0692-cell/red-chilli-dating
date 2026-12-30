/* ===== GOOGLE REDIRECT RETURN CHECK ===== */

const isGoogleReturn =
    sessionStorage.getItem("rc_google_redirect_pending") === "1";


function rcHideAuthUIForRedirect() {
    const preloader = document.getElementById("redchilli-preloader");
    if (preloader) {
        preloader.style.display = "none";
    }

    const modal = document.getElementById("loginModal");
    if (modal) {
        modal.style.display = "none";
        modal.classList.add("hidden");
    }

    const landing = document.getElementById("landingApp");
    if (landing) {
        landing.style.display = "none";
    }

    document.body.classList.remove("preloader-active", "login-open");
}

function rcShowLandingFallback() {
    sessionStorage.removeItem("rc_google_redirect_pending");
    const preloader = document.getElementById("redchilli-preloader");
    if (preloader) {
        preloader.style.display = "none";
    }
    document.body.classList.remove("preloader-active");

    const landing = document.getElementById("landingApp");
    if (landing) {
        landing.style.display = "block";
    }
}

if (isGoogleReturn) {
    rcHideAuthUIForRedirect();
    document.addEventListener("DOMContentLoaded", rcHideAuthUIForRedirect);
}


/* ===== RED CHILLI PRELOADER ENGINE ===== */

document.addEventListener("DOMContentLoaded", () => {

    // GOOGLE LOGIN KE BAAD PRELOADER DOBARA MAT CHALAO
    if (isGoogleReturn) {
        rcHideAuthUIForRedirect();

        const preloader = document.getElementById('redchilli-preloader');
        if (preloader) {
            preloader.style.display = 'none';
        }

        document.body.classList.remove('preloader-active');
        return;
    }

    // NORMAL FIRST PAGE LOAD
    document.body.classList.add('preloader-active');

    const canvas = document.getElementById('fireCanvas');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    let width, height;

    function resizeCanvas() {
        width = canvas.width = window.innerWidth;
        height = canvas.height = window.innerHeight;
    }

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    // BLAST PARTICLES
    let blastParticles = [];

    // CHILLI PULSE ANIMATION
    const pulseTL = typeof gsap !== 'undefined'
        ? gsap.timeline({ repeat: -1, yoyo: true })
        : null;

    if (pulseTL) {
        pulseTL.to("#mainChilli", {
            scale: 1.03,
            duration: 0.8,
            ease: "sine.inOut"
        });
    }

    // BLAST PARTICLE CLASS
    class BlastParticle {
        constructor(x, y) {
            this.x = x;
            this.y = y;

            const angle = Math.random() * Math.PI * 2;
            const speed = Math.random() * 26 + 10;

            this.vx = Math.cos(angle) * speed;
            this.vy = Math.sin(angle) * speed;

            this.size = Math.random() * 22 + 8;

            this.opacity = 1;
            this.gravity = 0.12;
            this.friction = 0.95;

            this.rotation = Math.random() * 360;
            this.rotSpeed = (Math.random() - 0.5) * 12;

            this.type = Math.floor(Math.random() * 3);

            const colors = [
                '#FF2200',
                '#FF4500',
                '#FFD700',
                '#FF0055',
                '#D2143A'
            ];

            this.color = colors[Math.floor(Math.random() * colors.length)];
        }

        update() {
            this.vx *= this.friction;
            this.vy *= this.friction;
            this.vy += this.gravity;
            this.x += this.vx;
            this.y += this.vy;
            this.opacity -= 0.0025;
            this.rotation += this.rotSpeed;
        }

        draw() {
            ctx.save();
            ctx.translate(this.x, this.y);
            ctx.rotate((this.rotation * Math.PI) / 180);
            ctx.globalAlpha = Math.max(0, this.opacity);

            if (this.type === 0) {
                ctx.fillStyle = '#FF0033';
                ctx.beginPath();

                let topCurveHeight = this.size * 0.3;

                ctx.moveTo(0, topCurveHeight);
                ctx.bezierCurveTo(0, 0, -this.size / 2, 0, -this.size / 2, topCurveHeight);
                ctx.bezierCurveTo(-this.size / 2, (this.size + topCurveHeight) / 2, 0, this.size, 0, this.size);
                ctx.bezierCurveTo(0, this.size, this.size / 2, (this.size + topCurveHeight) / 2, this.size / 2, topCurveHeight);
                ctx.bezierCurveTo(this.size / 2, 0, 0, 0, 0, topCurveHeight);
                ctx.fill();
            } else if (this.type === 1) {
                ctx.fillStyle = this.color;
                ctx.beginPath();
                ctx.arc(0, 0, this.size / 2, 0, Math.PI * 2);
                ctx.fill();
            } else {
                ctx.fillStyle = '#D2143A';
                ctx.beginPath();
                ctx.ellipse(0, 0, this.size / 2, this.size / 4, Math.PI / 4, 0, Math.PI * 2);
                ctx.fill();
            }

            ctx.restore();
        }
    }

    // BLAST ANIMATION LOOP
    function renderLoop() {
        ctx.clearRect(0, 0, width, height);

        blastParticles.forEach((p, index) => {
            p.update();
            p.draw();
            if (p.opacity <= 0) {
                blastParticles.splice(index, 1);
            }
        });

        requestAnimationFrame(renderLoop);
    }

    renderLoop();

    // CHILLI BLAST FUNCTION
    function triggerChilliBlast() {
        if (pulseTL) pulseTL.kill();

        const chilli = document.getElementById('mainChilli');
        if (!chilli) return;

        const rect = chilli.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 8;

        if (typeof gsap !== 'undefined') {
            gsap.to("#mainChilli", {
                scale: 2.5,
                opacity: 0,
                duration: 0.2,
                ease: "power3.in",
                onComplete: () => {
                    chilli.style.display = 'none';

                    for (let i = 0; i < 300; i++) {
                        blastParticles.push(new BlastParticle(centerX, centerY));
                    }

                    gsap.to("#redchilli-preloader", {
                        opacity: 0,
                        duration: 1.2,
                        delay: 2.2,
                        ease: "power2.out",
                        onComplete: () => {
                            const preloader = document.getElementById('redchilli-preloader');
                            if (preloader) {
                                preloader.style.display = 'none';
                            }
                            document.body.classList.remove('preloader-active');
                        }
                    });
                }
            });
        } else {
            chilli.style.display = 'none';
            const preloader = document.getElementById('redchilli-preloader');
            if (preloader) {
                preloader.style.display = 'none';
            }
            document.body.classList.remove('preloader-active');
        }
    }

    setTimeout(triggerChilliBlast, 3500);
});


/* ===== MAIN SITE JAVASCRIPT FUNCTIONS ===== */

function openLoginModal() {
    if (
        isGoogleReturn ||
        sessionStorage.getItem("rc_google_redirect_pending") === "1"
    ) {
        return;
    }

    const modal = document.getElementById('loginModal');
    if (modal) {
        modal.classList.remove('hidden');
        modal.style.display = 'flex';
    }
    document.body.classList.add('login-open');
}

function closeLoginModal() {
    const modal = document.getElementById('loginModal');
    if (modal) {
        modal.style.display = 'none';
        modal.classList.add('hidden');
        document.body.classList.remove('login-open');
    }
}

function bringToFront(selectedCard) {
    document.querySelectorAll('.custom-couple-footer .solid-card')
        .forEach(card => {
            card.classList.remove('active-card');
        });
    selectedCard.classList.add('active-card');
}


/* ===== AUTOMATIC TRANSLATION ENGINE ===== */

let originalTextNodes = [];

window.addEventListener('DOMContentLoaded', () => {
    cacheOriginalTexts();
});

function cacheOriginalTexts() {
    const walker = document.createTreeWalker(
        document.body,
        NodeFilter.SHOW_TEXT,
        null,
        false
    );

    let node;
    while (node = walker.nextNode()) {
        const text = node.nodeValue.trim();
        if (
            text.length > 0 &&
            node.parentElement.tagName !== 'SCRIPT' &&
            node.parentElement.tagName !== 'STYLE' &&
            !node.parentElement.classList.contains('tinder-lang-dropdown')
        ) {
            originalTextNodes.push({
                node: node,
                originalText: node.nodeValue
            });
        }
    }
}

async function autoTranslatePage(targetLang) {
    if (targetLang === 'en') {
        originalTextNodes.forEach(item => {
            item.node.nodeValue = item.originalText;
        });
        return;
    }

    let validItems = originalTextNodes.filter(item =>
        item.originalText.trim().length > 0
    );

    let combinedText = validItems
        .map(item => item.originalText.trim())
        .join(' ||| ');

    if (!combinedText) return;

    try {
        const apiUrl =
            `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${targetLang}&dt=t&q=${encodeURIComponent(combinedText)}`;

        const res = await fetch(apiUrl);
        const data = await res.json();

        if (data && data[0]) {
            let fullTranslatedText = data[0]
                .map(item => item[0])
                .join('');

            let translatedArray = fullTranslatedText.split('|||');

            validItems.forEach((item, index) => {
                if (translatedArray[index]) {
                    item.node.nodeValue = translatedArray[index].trim();
                }
            });
        }
    } catch (err) {
        console.error("Translation Error:", err);
    }
}


/* ===== FIREBASE SETUP ===== */

let rcOpenDashboard = async function () {};

if (typeof firebase !== 'undefined') {
    const firebaseConfig = {
        apiKey: "AIzaSyDjpID10AEaSFhhr_dF3v2rl6EwD9RlCsI",
        authDomain: "redchilli-online-dating.firebaseapp.com",
        projectId: "redchilli-online-dating",
        storageBucket: "redchilli-online-dating.firebasestorage.app",
        messagingSenderId: "581259008314",
        appId: "1:581259008314:web:1d4a5eed339bfe5bd45803"
    };

    if (!firebase.apps.length) {
        firebase.initializeApp(firebaseConfig);
    }

    const auth = firebase.auth();
    if (auth && auth.setPersistence && firebase.auth.Auth && firebase.auth.Auth.Persistence) {
        auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL).catch(() => {});
    }

    let rcRedirectingToDashboard = false;

    function rcExtractGoogleProfile(user, result) {
        const pData =
            (user && Array.isArray(user.providerData) && user.providerData[0]) || {};
        const gProfile =
            (result && result.additionalUserInfo && result.additionalUserInfo.profile) || {};

        const resolvedPhoto =
            (user && user.photoURL) ||
            pData.photoURL ||
            gProfile.picture ||
            "";

        return {
            name:
                (user && user.displayName) ||
                pData.displayName ||
                gProfile.name ||
                "",
            email:
                (user && user.email) ||
                pData.email ||
                gProfile.email ||
                "",
            photo: resolvedPhoto
        };
    }

    async function rcSaveGoogleProfileToFirestore(user, profile) {
        try {
            localStorage.setItem("rc_google_user", JSON.stringify({
                uid: user.uid,
                name: profile.name || "",
                email: profile.email || "",
                photo: profile.photo || ""
            }));
        } catch (e) {}

        if (typeof firebase !== "undefined" && firebase.firestore && user && user.uid) {
            try {
                await firebase.firestore()
                    .collection("users")
                    .doc(user.uid)
                    .set({
                        uid: user.uid,
                        name: profile.name || "",
                        fullName: profile.name || "",
                        email: profile.email || "",
                        photo: profile.photo || "",
                        photoURL: profile.photo || "",
                        provider: "google",
                        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                    }, { merge: true });
            } catch (err) {
                console.error("Firestore profile save error:", err);
            }
        }
    }

    rcOpenDashboard = async function (user, result) {
        if (!user || rcRedirectingToDashboard) return;

        let profile = rcExtractGoogleProfile(user, result);

        if (!profile.name && !profile.email && result && result.user) {
            profile = rcExtractGoogleProfile(result.user, result);
        }

        if (!profile.name && !profile.email && user.email) {
            profile.email = user.email;
            profile.name = user.email.split("@")[0];
        }

        if (!profile.name && !profile.email) {
            rcShowLandingFallback();
            return;
        }

        rcRedirectingToDashboard = true;
        rcHideAuthUIForRedirect();

        await rcSaveGoogleProfileToFirestore(user, profile);

        const params = new URLSearchParams({
            view: "profile",
            gname: profile.name,
            gemail: profile.email,
            gphoto: profile.photo
        });

        sessionStorage.removeItem("rc_google_redirect_pending");
        window.location.replace(
            "/Extra%20code%20check%20/index.html?" + params.toString()
        );
    };

    if (isGoogleReturn) {
        let unsubscribe = () => {};

        const authWaitTimer = setTimeout(() => {
            unsubscribe();
            if (!rcRedirectingToDashboard) {
                rcShowLandingFallback();
                console.log("Google authentication timed out.");
            }
        }, 8000);

        unsubscribe = auth.onAuthStateChanged((user) => {
            if (user) {
                clearTimeout(authWaitTimer);
                unsubscribe();
                rcOpenDashboard(user);
            }
        });

        auth.getRedirectResult()
            .then((result) => {
                const user = (result && result.user)
                    ? result.user
                    : auth.currentUser;

                if (user) {
                    clearTimeout(authWaitTimer);
                    unsubscribe();
                    rcOpenDashboard(user, result);
                } else {
                    setTimeout(() => {
                        if (!rcRedirectingToDashboard && !auth.currentUser) {
                            clearTimeout(authWaitTimer);
                            unsubscribe();
                            rcShowLandingFallback();
                        }
                    }, 1500);
                }
            })
            .catch((error) => {
                clearTimeout(authWaitTimer);
                unsubscribe();
                rcShowLandingFallback();
                console.error("Google Redirect Error:", error);
                alert("Google Login Error: " + (error && error.message ? error.message : error));
            });
    }
}



/* ===== AUTH FUNCTIONS ===== */

//== google login 
function handleGoogleLogin() {
    if (typeof firebase === 'undefined' || !firebase.auth) {
        alert("Firebase Auth load nahi hua hai!");
        return;
    }

    const provider = new firebase.auth.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });

    firebase.auth().signInWithPopup(provider)
        .then((result) => {
            sessionStorage.removeItem("rc_google_redirect_pending");
            if (result && result.user) {
                rcOpenDashboard(result.user, result);
            }
        })
        .catch((error) => {
            console.error("Google Popup Error:", error);

            if (
                error &&
                (error.code === "auth/popup-blocked" ||
                 error.code === "auth/operation-not-supported-in-this-environment" ||
                 error.code === "auth/web-storage-unsupported")
            ) {
                sessionStorage.setItem("rc_google_redirect_pending", "1");
                firebase.auth().signInWithRedirect(provider).catch((err2) => {
                    rcShowLandingFallback();
                    alert("Google Login Error: " + (err2 && err2.message ? err2.message : err2));
                });
                return;
            }

            if (error && error.code === "auth/popup-closed-by-user") {
                rcShowLandingFallback();
                return;
            }

            rcShowLandingFallback();
            alert("Google Login Error: " + (error && error.message ? error.message : error));
        });
}

//-- EMAIL LOGIN - oldsystem unchanged--//
function handleEmailLogin() {
    window.location.href = "/details.html";
}

//--function handle trouble login--//
function handleTroubleLogin() {
    const modal = document.getElementById("troubleModal");
    if (modal) {
        modal.classList.remove("hidden");
        modal.classList.add("flex");
    }
}

function closeTroubleModal() {
    const modal = document.getElementById("troubleModal");
    if (modal) {
        modal.classList.add("hidden");
        modal.classList.remove("flex");
    }
}

//-- PASSWORD recovery--//
//-- PASSWORD recovery--//
function sendRecoveryEmail(event) {
    if (event && typeof event.preventDefault === "function") {
        event.preventDefault();
    }

    const emailInput =
        document.getElementById("recoveryEmail") ||
        document.querySelector("#troubleModal input[type='email']") ||
        document.querySelector("#troubleModal input");

    if (!emailInput) {
        alert("Error: Email input box not found!");
        return;
    }

    const email = (emailInput.value || "").trim();
    if (!email) {
        alert("Please enter your email!");
        emailInput.focus();
        return;
    }

    if (typeof firebase === "undefined" || !firebase.auth) {
        alert("Error: Firebase Auth It has not loaded!");
        return;
    }

    firebase.auth().sendPasswordResetEmail(email)
        .then(() => {
            alert("Email sent! Check your inbox: " + email);
            emailInput.value = "";
            closeTroubleModal();
        })
        .catch((error) => {
            alert("Firebase Error: " + (error && error.message ? error.message : error));
        });
}

document.addEventListener("DOMContentLoaded", () => {
    const recoveryBtn = document.getElementById("recoveryBtn");
    if (recoveryBtn) {
        recoveryBtn.addEventListener("click", sendRecoveryEmail);
    }
});



/* ===== RED CHILLI PUBLIC PAGES SYSTEM ===== */

const publicPages = {
    safety: {
        title: "Safety Tips",
        content: `
                       <h2>Your Safety Matters</h2>
            <p>RED CHILLI is committed to creating a safe and respectful social communication community.</p>

            <h2>Protect Your Personal Information</h2>
            <p>Never share your passwords, banking details, UPI PIN, OTPs or sensitive personal information with strangers.</p>

            <h2>Stay on the Platform</h2>
            <p>Keep your conversations, audio calls and video calls inside RED CHILLI for your privacy and security.</p>

            <h2>Meet Safely</h2>
            <p>For your first meeting, choose a public place and inform someone you trust about your plans.</p>

            <h2>Report Suspicious Activity</h2>
            <p>If someone makes you uncomfortable, asks for money or behaves abusively, immediately block or report that profile.</p>
        `
    },
    guidelines: {
        title: "Community Guidelines",
        content: `
            <h2>Respect Everyone</h2>
            <p>Treat every member with kindness, honesty and respect.</p>

            <h2>Authentic Profiles</h2>
            <p>Use your real identity and do not impersonate another person.</p>

            <h2>No Harassment</h2>
            <p>Harassment, threats, hate speech, nudity and abusive behaviour are strictly prohibited.</p>

            <h2>Appropriate Content</h2>
            <p>Do not share illegal, threatening, fraudulent or abusive content.</p>
        `
    },
    help: {
        title: "Help & FAQ",
        content: `
            <h2>How do I create an account?</h2>
            <p>Use the Login option and follow the registration process using your phone number or Google account.</p>

            <h2>How do coins work on RED CHILLI?</h2>
            <p>Coins are virtual credits used on the platform to initiate instant chats, audio calls and video calls with verified members.</p>

            <h2>How do I reset my password?</h2>
            <p>Open the Login window and select the password recovery option.</p>

            <h2>How do I report a profile?</h2>
            <p>Use the available reporting option for the profile that concerns you.</p>

            <h2>Need more help?</h2>
            <p>Contact our support team anytime at <a href="mailto:toonnova.official@gmail.com" style="color:#e11d48; font-weight:bold;">toonnova.official@gmail.com</a>.</p>
        `
    },
    privacy: {
        title: "Privacy Policy",
        content: `
            <h2>1. Introduction</h2>
            <p>This Privacy Policy explains how RED CHILLI collects, uses and protects information when you use our platform. <strong>Effective Date:</strong> December 2026.</p>

            <h2>2. Information We Collect</h2>
            <p>Information may include account details (name, email, phone number), profile information, photos and information you choose to provide.</p>

            <h2>3. How We Use Information</h2>
            <p>We use information to operate the platform, provide chat and audio/video calling features, process payments securely, improve user experience and maintain safety.</p>

            <h2>4. Information Protection</h2>
            <p>We use industry-standard cloud security (Firebase Authentication and HTTPS encryption) to protect information against unauthorized access. We never sell your personal data to third parties.</p>

            <h2>5. Your Choices</h2>
            <p>You should review your profile information and use available account settings to manage your information.</p>

            <h2>6. Contact</h2>
            <p>For privacy-related questions, contact RED CHILLI Support at <a href="mailto:toonnova.official@gmail.com" style="color:#e11d48; font-weight:bold;">toonnova.official@gmail.com</a>.</p>
        `
    },
    terms: {
        title: "Terms of Service",
        content: `
            <h2>1. Acceptance of Terms</h2>
            <p>By accessing or using RED CHILLI, you agree to follow these Terms of Service.</p>

            <h2>2. Eligibility</h2>
            <p>Users must be at least 18 years old to use this platform.</p>

            <h2>3. User Responsibilities</h2>
            <p>You are responsible for the information and content you share through your account and agree to use the platform strictly for lawful social communication.</p>

            <h2>4. Virtual Credits &amp; Payments</h2>
            <p>Purchases made for coins or memberships are processed through authorized payment gateways. Misuse or fraudulent chargebacks may result in account termination.</p>

            <h2>5. Prohibited Activities</h2>
            <p>Fraud, impersonation, harassment and misuse of the platform are prohibited.</p>

            <h2>6. Account Suspension</h2>
            <p>Accounts that violate platform rules may be restricted or suspended.</p>

            <h2>7. Changes to Terms</h2>
            <p>These terms may be updated when necessary. Updated terms will be published on this page.</p>
        `
    },
    cookies: {
        title: "Cookie Policy",
        content: `
            <h2>What Are Cookies?</h2>
            <p>Cookies are small text files that websites store in your browser to improve your experience.</p>

            <h2>Why We Use Cookies</h2>
            <p>We use essential cookies to maintain secure login sessions, remember language preferences and improve website functionality.</p>

            <h2>Third-Party Services</h2>
            <p>Trusted services used by our platform (such as Firebase Authentication and authorized payment gateways) may also use cookies to keep logins and transactions secure.</p>

            <h2>Managing Cookies</h2>
            <p>You can manage or delete cookies through your browser settings. Some website features may not work properly if essential cookies are disabled.</p>
        `
    },
    contact: {
        title: "Contact Support",
        content: `
            <h2>We're Here to Help</h2>
            <p>For account, billing, safety, privacy or technical questions, please contact the RED CHILLI support team.</p>

            <h2>Support Information</h2>
            <p>Official Support Email: <a href="mailto:toonnova.official@gmail.com" style="color:#e11d48; font-weight:bold;">toonnova.official@gmail.com</a></p>
            <p>Response Time: Within 24–48 business hours.</p>
            <p>Support Hours: Monday to Friday, 10:00 AM – 7:00 PM IST.</p>
        `
    },
    
        Refund: {
        title: "Refund Policy",
        content: `
            <h2>1. Digital Goods (No Refund Policy)</h2>
            <p>All purchases made on RED CHILLI (operated by <strong>Pradip Gupta</strong>), including Coin Packs, Gold Membership, and VIP Membership, are digital goods and services delivered instantly to your account. Therefore, <strong>all sales are final and non-refundable</strong> once credited.</p>

            <h2>2. Failed or Duplicate Transactions</h2>
            <p>If money is deducted from your bank account/UPI/card due to a technical error and coins or membership are not credited, or if you were charged twice for the same order:</p>
            <p>• Failed transactions are usually auto-reversed by your bank within <strong>5–7 business days</strong>.</p>
            <p>• If not reversed, please email us with your <strong>Transaction ID</strong>, <strong>Registered Email</strong>, and <strong>Payment Screenshot</strong>. After verification, any eligible refund will be processed to your original payment method within <strong>5–7 business days</strong>.</p>

            <h2>3. Subscription Cancellation</h2>
            <p>You may choose not to renew your membership at any time. Cancelling stops future charges, but does not refund the amount already paid for the current billing cycle.</p>

<h2>4. Account Violations</h2>
<p>Accounts permanently banned or suspended due to violations of our Community Guidelines or Terms of Service are <strong>not eligible for refunds</strong> of remaining coins or active subscriptions.</p>

            <h2>5. Contact for Billing Support</h2>
            <p>For any payment or refund queries, please email us at <a href="mailto:toonnova.official@gmail.com" style="color:#e11d48; font-weight:bold;">toonnova.official@gmail.com</a>.</p>
        `
    },
    
        Pricing: {
        title: "Plans & Coin Pricing",
        content: `
            <h2>Coin Packs (Virtual Credits)</h2>
            <p><strong>Starter Pack:</strong> ₹29 (for instant chats & calls)</p>
            <p><strong>Hot Pack:</strong> ₹59</p>
            <p><strong>Big Spark Pack:</strong> ₹99</p>

            <h2>Premium Memberships</h2>
            <p><strong>Gold Membership:</strong> ₹299 / month</p>
            <p><strong>VIP Membership:</strong> ₹599 / month</p>

            <p style="margin-top:20px; color:#555;"><em>All prices are in Indian Rupees (INR). To purchase coins or activate a membership, please log in or sign up on RED CHILLI.</em></p>
        `
    }
};



/*-- open buplic page--*/
function openPublicPage(pageName) {
    const page = publicPages[pageName];
    if (!page) return;

    const landing = document.getElementById("landingApp");
    const publicView = document.getElementById("publicPageView");
    const content = document.getElementById("publicPageContent");

    if (!landing || !publicView || !content) return;

    content.innerHTML = `
        <div class="public-page-content">
            <h1>${page.title}</h1>
            ${page.content}
        </div>
    `;

    landing.style.display = "none";
    publicView.style.display = "block";

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });
}

/*--back to landing page wala--*/
function closePublicPage() {
    const landing = document.getElementById("landingApp");
    const publicView = document.getElementById("publicPageView");

    if (!landing || !publicView) return;

    publicView.style.display = "none";
    landing.style.display = "block";

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });
}

/*-- ye login popup ke andar term privacy khulne wala--*/
function openPublicPageFromModal(pageName) {
    closeLoginModal();
    openPublicPage(pageName);
}


