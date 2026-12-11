let selectedCoins = 50;
let selectedAmount = 49;
let activePickerField = '';
let selectedMethod = 'razorpay'; 

let userPhotos = [
    "https://via.placeholder.com/400x500/333333/ffffff?text=Photo+1",
    "https://via.placeholder.com/400x500/444444/ffffff?text=Photo+2",
    "https://via.placeholder.com/400x500/555555/ffffff?text=Photo+3",
    "https://via.placeholder.com/400x500/666666/ffffff?text=Photo+4"
];
let currentPhotoIndex = 0;

// Auto open Edit Profile Modal on page load (Mandatory Onboarding)
window.addEventListener('DOMContentLoaded', () => {
    const isProfileSaved = localStorage.getItem('redchilli_profile_saved');
    if (!isProfileSaved) {
        openEditModal();
    }
});

function toggleSidebar() { 
    document.getElementById('sidebar').classList.toggle('hidden'); 
}

// Dynamic Picker Logic
function openCustomPicker(fieldTitle, options) {
    activePickerField = fieldTitle;
    document.getElementById('pickerTitle').innerText = fieldTitle;
    const container = document.getElementById('pickerOptionsList');
    container.innerHTML = '';

    options.forEach(opt => {
        const btn = document.createElement('button');
        btn.className = "w-full text-left p-3 bg-gray-700/60 hover:bg-red-600 text-white rounded-xl font-medium text-xs md:text-sm transition flex justify-between items-center";
        btn.innerHTML = `<span>${opt}</span> <i class="fa-solid fa-check text-xs opacity-0 hover:opacity-100"></i>`;
        btn.onclick = function() {
            const targetEl = document.getElementById(`val-${fieldTitle}`);
            if (targetEl) {
                targetEl.innerText = opt;
                targetEl.className = "text-xs text-yellow-400 font-bold";
                if (fieldTitle === 'Gender') {
                    targetEl.className = "font-bold text-white";
                }
            }
            closeCustomPicker();
        };
        container.appendChild(btn);
    });

    document.getElementById('customPickerModal').classList.remove('hidden');
}

function closeCustomPicker() { 
    document.getElementById('customPickerModal').classList.add('hidden'); 
}

// Coin Store Logic
function openCoinStore() { 
    document.getElementById('coinStoreModal').classList.remove('hidden'); 
}

function closeCoinStore() { 
    document.getElementById('coinStoreModal').classList.add('hidden'); 
}

function selectCoinPack(coins, price) {
    selectedCoins = coins;
    selectedAmount = price;
    document.getElementById('selectedPayAmount').innerText = price;
}

function setPayMethod(method, e) {
    selectedMethod = method;
    
    // Remove active styles from all payment buttons
    const payBtns = document.querySelectorAll('.pay-btn');
    payBtns.forEach(btn => {
        btn.classList.remove('active', 'border-yellow-400', 'bg-yellow-500/15', 'text-white');
        btn.classList.add('border-gray-600', 'bg-gray-700/80', 'text-gray-200');
    });

    // Highlight the clicked button
    const clickedBtn = e ? e.currentTarget : event.currentTarget;
    clickedBtn.classList.remove('border-gray-600', 'bg-gray-700/80', 'text-gray-200');
    clickedBtn.classList.add('active', 'border-yellow-400', 'bg-yellow-500/15', 'text-white');
}

function processCoinPayment() {
    const amount = document.getElementById('selectedPayAmount').innerText;

    if (selectedMethod === 'razorpay') {
        alert('Razorpay Checkout is opening... (Amount: ₹' + amount + ')');
    } else if (selectedMethod === 'paypal') {
        alert('Redirecting to PayPal.... (Amount: ₹' + amount + ')');
    }

    let currentCoins = parseInt(document.getElementById('userCoinBalance').innerText);
    let newCoins = currentCoins + selectedCoins;
    document.getElementById('userCoinBalance').innerText = newCoins;
    alert(`🎉 Success! Added ${selectedCoins} Coins to your Redchilli Wallet.`);
    closeCoinStore();
}

function validatePhone() {
    const phone = document.getElementById('inputPhone').value.trim();
    const tick = document.getElementById('phoneBlueTick');
    if (phone.length >= 10) tick.classList.remove('hidden');
    else tick.classList.add('hidden');
}

// Modals Controls
function openEditModal() { 
    document.getElementById('editProfileModal').classList.remove('hidden'); 
}

function closeEditModal() { 
    document.getElementById('editProfileModal').classList.add('hidden'); 
}

function openPreviewModal() { 
    updatePhotoSlider();
    document.getElementById('previewModal').classList.remove('hidden'); 
}

function closePreviewModal() { 
    document.getElementById('previewModal').classList.add('hidden'); 
}

function openDeleteModal() { 
    document.getElementById('deleteModal').classList.remove('hidden'); 
}

function closeDeleteModal() { 
    document.getElementById('deleteModal').classList.add('hidden'); 
}

// MULTI-PHOTO SLIDER CONTROLS
function setPhotoSlide(index) {
    currentPhotoIndex = index;
    updatePhotoSlider();
}

function changePhotoSlide(direction) {
    currentPhotoIndex += direction;
    if (currentPhotoIndex < 0) currentPhotoIndex = userPhotos.length - 1;
    if (currentPhotoIndex >= userPhotos.length) currentPhotoIndex = 0;
    updatePhotoSlider();
}

function updatePhotoSlider() {
    document.getElementById('previewImg').src = userPhotos[currentPhotoIndex];
    
    for (let i = 0; i < 4; i++) {
        const bar = document.getElementById(`bar-${i}`);
        const thumb = document.getElementById(`thumb-${i}`);
        
        if (thumb && userPhotos[i]) thumb.src = userPhotos[i];

        if (i === currentPhotoIndex) {
            if (bar) bar.className = "h-1 flex-1 bg-white rounded-full transition-all duration-300";
            if (thumb) thumb.className = "w-12 h-12 rounded-xl object-cover border-2 border-red-500 cursor-pointer transition opacity-100";
        } else {
            if (bar) bar.className = "h-1 flex-1 bg-white/40 rounded-full transition-all duration-300";
            if (thumb) thumb.className = "w-12 h-12 rounded-xl object-cover border-2 border-transparent opacity-60 hover:opacity-100 cursor-pointer transition";
        }
    }
}

function saveProfile() {
    const name = document.getElementById('inputFullName').value.trim();
    const age = document.getElementById('inputAge').value.trim();
    const genderEl = document.getElementById('val-Gender');
    const gender = genderEl ? genderEl.innerText : 'Male';
    const bio = document.getElementById('inputBio').value.trim();

    if (!name || !age) {
        alert("कृपया अपना नाम और उम्र भरें!");
        return;
    }

    document.getElementById('sidebarUserName').innerText = `${name}, ${age}`;
    document.getElementById('headerUserName').innerText = name;
    document.getElementById('prevName').innerText = `${name}, ${age}`;
    document.getElementById('prevGenderAge').innerText = `${gender} • ${age} Yrs`;
    if (bio) document.getElementById('prevBio').innerText = `"${bio}"`;

    const badge = document.getElementById('profileStatusBadge');
    badge.className = "inline-block bg-green-500/20 text-green-400 text-[11px] font-bold px-2 py-0.5 rounded border border-green-500/30 mb-1";
    badge.innerText = "✓ Profile Complete";

    localStorage.setItem('redchilli_profile_saved', 'true');
    closeEditModal();
}

function previewImage(event) {
    const files = event.target.files;
    if (files && files.length > 0) {
        for (let i = 0; i < Math.min(files.length, 4); i++) {
            const reader = new FileReader();
            const index = i;
            reader.onload = function(e) {
                const url = e.target.result;
                userPhotos[index] = url;
                
                if (index === 0) {
                    document.getElementById('avatarContainer').innerHTML = `<img src="${url}" class="w-full h-full object-cover">`;
                    document.getElementById('headerUserImg').src = url;
                    document.getElementById('headerUserImg').classList.remove('hidden');
                    document.getElementById('headerUserIcon').classList.add('hidden');
                }
                updatePhotoSlider();
            }
            reader.readAsDataURL(files[i]);
        }
    }
}

function shareRedchilli() {
    if (navigator.share) {
        navigator.share({ title: 'Redchilli', text: 'Chat on Redchilli!', url: window.location.href }).catch(() => {});
    } else {
        navigator.clipboard.writeText(window.location.href);
        alert("App Link Copied!");
    }
}

function submitDeleteRequest() {
    const email = document.getElementById('delEmail').value.trim();
    const phone = document.getElementById('delPhone').value.trim();
    const reason = document.getElementById('delReason').value.trim();

    if (!email || !phone || !reason) {
        alert("Please fill in the complete details!");
        return;
    }

    alert("✅ Your account deletion request has been sent to Redchilli Support for review within 48 hours.");
    closeDeleteModal();
}

function handleLogout() {
    localStorage.clear();
    sessionStorage.clear();
    window.location.reload();
}





const firebaseUsers = [
    {
        id: "u1",
        name: "Jiana Aember",
        age: 26,
        rating: "4.9",
        location: "London",
        theme: "cream",
        image: "https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?w=800",
        voiceBio: "Hey there! Looking for someone to share late night coffee & soft music with.",
        audioUrl: "https://cdn.pixabay.com/download/audio/2022/05/27/audio_1808fbf07a.mp3",
        hasSchedule: false
    },
    {
        id: "u2",
        name: "Wasten nanse",
        age: 28,
        rating: "4.8",
        location: "New York",
        theme: "dark",
        image: "https://files.catbox.moe/6tn5g4.jpg",
        bioText: "28 yrs • Thoughtful & energetic profile.",
        voiceBio: null,
        hasSchedule: false
    },
    {
        id: "u3",
        name: "Ivan Ellanpark",
        age: 29,
        rating: "5.0",
        location: "London",
        theme: "brown",
        image: "https://files.catbox.moe/u9nzs8.jpg",
        voiceBio: null,
        hasSchedule: true
    }
];

function renderGrid(users) {
    const grid = document.getElementById('profilesGrid');
    
    if (!grid) return;

    if (!users || users.length === 0) {
        grid.innerHTML = `
            <div class="col-span-3 text-center py-16 text-neutral-500">
                <i class="fa-solid fa-user-slash text-4xl mb-3 text-pink-500/50"></i>
                <p class="text-sm font-medium">No matching profiles found.</p>
            </div>`;
        return;
    }

    grid.innerHTML = users.map((user, index) => {
        const floatClass = `mockup-pos-${index % 3}`;
        const glowId = `glow-${user.id}`;
        
        let glowColors = `
            <stop offset="0%" stop-color="#ec4899" stop-opacity="1" />
            <stop offset="100%" stop-color="#8b5cf6" stop-opacity="0" />`;
        
        if(user.theme === 'cream') {
            glowColors = `
                <stop offset="0%" stop-color="#3b82f6" stop-opacity="1" />
                <stop offset="100%" stop-color="#1d4ed8" stop-opacity="0" />`;
        } else if(user.theme === 'brown') {
            glowColors = `
                <stop offset="0%" stop-color="#f59e0b" stop-opacity="1" />
                <stop offset="100%" stop-color="#78350f" stop-opacity="0" />`;
        }

        return `
            <div class="min-w-[380px] ${floatClass}">
                <div class="relative mx-auto w-[380px] h-[800px] bg-[#121214] rounded-[56px] p-3 border border-neutral-800 shadow-[0_25px_60px_rgba(0,0,0,0.9)]">
                    
                    <svg class="glow-border-svg" viewBox="0 0 380 800" fill="none">
                        <defs>
                            <filter id="glowFilter" x="-20%" y="-20%" width="140%" height="140%">
                                <feGaussianBlur stdDeviation="4" result="blur" />
                                <feComposite in="SourceGraphic" in2="blur" operator="over" />
                            </filter>
                            <linearGradient id="${glowId}" x1="0%" y1="0%" x2="100%" y2="100%">
                                ${glowColors}
                            </linearGradient>
                        </defs>
                        <rect x="1.5" y="1.5" width="377" height="797" rx="53" stroke="url(#${glowId})" stroke-width="3.5" class="glow-line" filter="url(#glowFilter)" />
                    </svg>

                    <!-- STATUS BAR -->
                    <div class="absolute top-5 left-0 right-0 px-8 flex justify-between items-center text-xs font-bold z-40 ${user.theme === 'cream' ? 'text-black' : 'text-white'}">
                        <span class="text-xs">9:41</span>
                        <div class="w-24 h-5 bg-black rounded-full flex items-center justify-between px-2.5 gap-1 border border-neutral-800">
                            <div class="w-2.5 h-2.5 bg-[#080b14] rounded-full border border-blue-900"></div>
                        </div>
                        <div class="flex items-center gap-1.5 text-xs">
                            <i class="fa-solid fa-signal"></i>
                            <i class="fa-solid fa-battery-full text-sm"></i>
                        </div>
                    </div>

                    <!-- BODY -->
                    <div class="w-full h-full ${getThemeClass(user.theme)} rounded-[46px] overflow-hidden p-5 pt-14 flex flex-col justify-between relative z-10">
                        
                        ${user.theme !== 'cream' ? `<img src="${user.image}" class="absolute inset-0 w-full h-full object-cover">` : ''}
                        ${user.theme !== 'cream' ? `<div class="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent"></div>` : ''}

                        <!-- HEADER -->
                        <div class="relative z-10 flex justify-between items-center">
                            <span class="bg-black/40 backdrop-blur-md text-white text-xs font-bold px-3 py-1 rounded-full border border-white/10">📍 ${user.location}</span>
                            <span class="text-xs font-bold text-amber-400 bg-black/40 px-3 py-1 rounded-full border border-white/10">⭐ ${user.rating}</span>
                        </div>

                        ${user.theme === 'cream' ? `
                            <div class="relative rounded-3xl overflow-hidden h-72 shadow-sm border border-black/5">
                                <img src="${user.image}" class="w-full h-full object-cover">
                                <div class="absolute bottom-4 left-4 bg-black/60 backdrop-blur-md text-white text-xs font-black px-4 py-1.5 rounded-full">
                                    ${user.name}, ${user.age}
                                </div>
                            </div>
                        ` : ''}

                        <!-- CONTENT / AUDIO -->
                        <div class="relative z-10 space-y-4">
                            ${user.theme !== 'cream' ? `
                                <div>
                                    <h3 class="text-3xl font-black text-white flex items-center gap-2">${user.name} 💕</h3>
                                    <p class="text-xs text-neutral-300 mt-1">${user.bioText || user.age + ' yrs • Active now'}</p>
                                </div>
                            ` : ''}

                            ${user.voiceBio ? `
                                <div onclick="handleAudioPlay(this, '${user.audioUrl}')" class="cursor-pointer bg-white/90 backdrop-blur-md p-4 rounded-2xl border border-white/60 shadow-sm">
                                    <div class="flex items-center gap-2 mb-1.5">
                                        <div class="play-btn w-7 h-7 bg-black text-white rounded-full flex items-center justify-center text-xs">
                                            <i class="fa-solid fa-play"></i>
                                        </div>
                                        <div class="flex items-center gap-1 h-3.5">
                                            <span class="w-1 bg-amber-600 rounded-full b1 h-1"></span>
                                            <span class="w-1 bg-amber-600 rounded-full b2 h-1"></span>
                                            <span class="w-1 bg-amber-600 rounded-full b3 h-1"></span>
                                        </div>
                                        <span class="text-xs font-black text-amber-800 bg-amber-100 px-2.5 py-0.5 rounded-full ml-auto">🎙️ Voice Bio</span>
                                    </div>
                                    <p class="text-xs text-neutral-600 font-medium leading-tight">"${user.voiceBio}"</p>
                                </div>
                            ` : ''}

                            ${user.hasSchedule ? `
                                <div class="bg-black/60 border border-white/10 rounded-2xl p-4 backdrop-blur-md">
                                    <div class="flex justify-between items-center text-xs font-bold mb-2.5">
                                        <span>AUG, 2026</span>
                                        <span class="text-xs text-pink-400 font-bold">📅 Schedule</span>
                                    </div>
                                    <div class="grid grid-cols-7 gap-1 text-center text-xs text-neutral-400 font-bold">
                                        <span>M</span><span>T</span><span>W</span><span>T</span><span>F</span><span>S</span><span>S</span>
                                        <span class="text-white">10</span><span class="text-white">11</span><span class="bg-pink-500 text-white rounded-full font-black py-0.5">12</span><span class="text-white">13</span><span class="text-white">14</span>
                                    </div>
                                </div>
                            ` : ''}

                            <div class="grid grid-cols-2 gap-2.5 pt-1">
                                <button class="bg-white/20 backdrop-blur-md text-white font-bold py-3 rounded-xl text-xs flex items-center justify-center gap-2 border border-white/20">
                                    <i class="fa-solid fa-comments text-pink-400"></i> Chat
                                </button>
                                <button class="bg-gradient-to-r from-red-600 to-pink-600 text-white font-black py-3 rounded-xl text-xs flex items-center justify-center gap-2 shadow-lg">
                                    <i class="fa-solid fa-phone-volume text-amber-300"></i> Call
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

function getThemeClass(theme) {
    if(theme === 'cream') return 'bg-[#f5ead7] text-neutral-900';
    if(theme === 'brown') return 'bg-[#241310] text-white';
    return 'bg-black text-white';
}

// Audio Controller
let currentAudio = null;
let currentCard = null;

function handleAudioPlay(cardElement, audioUrl) {
    if (currentAudio && currentCard !== cardElement) {
        currentAudio.pause();
        if(currentCard) {
            currentCard.classList.remove('playing');
            cardElement.querySelector('.play-btn i').className = 'fa-solid fa-play';
        }
    }

    if (!cardElement.classList.contains('playing')) {
        currentAudio = new Audio(audioUrl);
        currentAudio.play().catch(() => {});
        cardElement.classList.add('playing');
        cardElement.querySelector('.play-btn i').className = 'fa-solid fa-pause';
        currentCard = cardElement;

        currentAudio.onended = () => {
            cardElement.classList.remove('playing');
            cardElement.querySelector('.play-btn i').className = 'fa-solid fa-play';
        };
    } else {
        currentAudio.pause();
        cardElement.classList.remove('playing');
        cardElement.querySelector('.play-btn i').className = 'fa-solid fa-play';
    }
}

// Filter Popup Toggle Logic
function toggleGridFilterPopup() {
    const popup = document.getElementById('gridFilterPopup');
    if(popup) popup.classList.toggle('hidden');
}

function applyFilters() {
    const maxAge = parseInt(document.getElementById('filterAge').value);
    const voiceBioOnly = document.getElementById('filterVoiceBio').checked;
    const scheduleOnly = document.getElementById('filterSchedule').checked;

    let filtered = firebaseUsers.filter(user => {
        if (user.age > maxAge) return false;
        if (voiceBioOnly && !user.voiceBio) return false;
        if (scheduleOnly && !user.hasSchedule) return false;
        return true;
    });

    renderGrid(filtered);
    toggleGridFilterPopup();
}

function resetFilters() {
    document.getElementById('filterAge').value = 35;
    document.getElementById('ageLabel').innerText = '35';
    document.getElementById('filterVoiceBio').checked = false;
    document.getElementById('filterSchedule').checked = false;
    renderGrid(firebaseUsers);
    toggleGridFilterPopup();
}

// Initial Load
document.addEventListener('DOMContentLoaded', () => {
    renderGrid(firebaseUsers);
});


// Check if user is logged in""