console.log("Diplo Extension Loaded");

// --- Overlay UI Generation ---
const overlayHTML = `
<div id="diplo-overlay-container">
    <div id="diplo-overlay-header">
        <span>Diplo Assistant</span>
        <button id="diplo-minimize" style="background:none;border:none;color:#aaa;cursor:pointer;">_</button>
    </div>
    <div id="diplo-overlay-content">
        <div class="diplo-tabs">
            <div class="diplo-tab active" data-target="control-panel">Controls</div>
            <div class="diplo-tab" data-target="profile-panel">Profiles</div>
        </div>

        <!-- Controls Section -->
        <div id="control-panel" class="diplo-section active">
            <div class="diplo-input-group">
                <label>
                    <input type="checkbox" id="diplo-auto-refresh"> Auto Refresh (Page)
                </label>
            </div>
            
             <div class="diplo-input-group">
                <label>Select Profile:</label>
                <select id="diplo-profile-select" class="diplo-input"></select>
            </div>

            <button id="diplo-autofill-btn" class="diplo-btn diplo-btn-primary">Auto-Fill Form <span style="font-size:11px;opacity:0.7;">(Alt+F)</span></button>
            <div id="diplo-status" class="diplo-status stopped">Ready</div>
        </div>

        <!-- Profile Section -->
        <div id="profile-panel" class="diplo-section">
            <div id="diplo-profile-list" class="diplo-profile-list"></div>
            <hr style="border-color:#444;margin:8px 0;">
            <div id="diplo-form-label" style="font-size:11px;color:#aaa;margin-bottom:6px;">Новый профиль:</div>
            <div class="diplo-input-group">
                <input type="text" id="d-lastname" class="diplo-input" placeholder="Lastname (Фамилия)">
            </div>
            <div class="diplo-input-group">
                <input type="text" id="d-firstname" class="diplo-input" placeholder="Firstname (Имя)">
            </div>
            <div class="diplo-input-group">
                <input type="text" id="d-email" class="diplo-input" placeholder="Email (без @gmail.com)">
            </div>
            <div class="diplo-input-group">
                <input type="text" id="d-passport" class="diplo-input" placeholder="Passport No">
            </div>
            <div class="diplo-input-group">
                <input type="text" id="d-phone" class="diplo-input" placeholder="Phone (\u0431\u0435\u0437 993)">
            </div>
            <button id="diplo-save-profile" class="diplo-btn diplo-btn-primary">Save Profile</button>
            <button id="diplo-cancel-edit" class="diplo-btn diplo-btn-secondary" style="display:none;">Отмена</button>
            <button id="diplo-clear-profiles" class="diplo-btn diplo-btn-secondary">Clear All</button>
        </div>
    </div>
</div>
`;

// Inject Overlay
const overlayNode = document.createElement('div');
overlayNode.innerHTML = overlayHTML;
document.body.appendChild(overlayNode);

// --- Logic Implementation ---

// UI References
const tabs = document.querySelectorAll('.diplo-tab');
const sections = document.querySelectorAll('.diplo-section');
const statusBox = document.getElementById('diplo-status');
const profileSelect = document.getElementById('diplo-profile-select');

// Tab Switching
tabs.forEach(tab => {
    tab.addEventListener('click', () => {
        tabs.forEach(t => t.classList.remove('active'));
        sections.forEach(s => s.classList.remove('active'));
        tab.classList.add('active');
        document.getElementById(tab.dataset.target).classList.add('active');
    });
});

// Minimize/Maximize (Simple toggle)
const contentDiv = document.getElementById('diplo-overlay-content');
document.getElementById('diplo-minimize').addEventListener('click', () => {
    if (contentDiv.style.display === 'none') {
        contentDiv.style.display = 'block';
    } else {
        contentDiv.style.display = 'none';
    }
});

// --- Profile Management (Chrome Storage) ---

let editingIndex = -1; // -1 — режим создания, >= 0 — режим редактирования

function setEditMode(idx, profile) {
    editingIndex = idx;
    const label = document.getElementById('diplo-form-label');
    const saveBtn = document.getElementById('diplo-save-profile');
    const cancelBtn = document.getElementById('diplo-cancel-edit');
    if (idx >= 0) {
        label.textContent = `Редактирование: ${profile.lastname} ${profile.firstname}`;
        label.style.color = '#4CAF50';
        saveBtn.textContent = 'Update Profile';
        cancelBtn.style.display = 'block';
        document.getElementById('d-lastname').value = profile.lastname;
        document.getElementById('d-firstname').value = profile.firstname;
        document.getElementById('d-email').value = profile.email;
        document.getElementById('d-passport').value = profile.passport;
        document.getElementById('d-phone').value = profile.phone;
    } else {
        label.textContent = 'Новый профиль:';
        label.style.color = '#aaa';
        saveBtn.textContent = 'Save Profile';
        cancelBtn.style.display = 'none';
        document.getElementById('d-lastname').value = '';
        document.getElementById('d-firstname').value = '';
        document.getElementById('d-email').value = '';
        document.getElementById('d-passport').value = '';
        document.getElementById('d-phone').value = '';
    }
}

function loadProfiles() {
    chrome.storage.local.get(['diplo_profiles', 'diplo_selected_profile'], (result) => {
        const profiles = result.diplo_profiles || [];
        const savedIdx = result.diplo_selected_profile ?? '';

        // Обновляем дропдаун
        profileSelect.innerHTML = '<option value="">-- Select Profile --</option>';
        profiles.forEach((p, index) => {
            const opt = document.createElement('option');
            opt.value = index;
            opt.innerText = `${p.lastname} ${p.firstname}`;
            profileSelect.appendChild(opt);
        });

        // Восстанавливаем выбранный профиль
        if (savedIdx !== '' && profiles[savedIdx]) {
            profileSelect.value = savedIdx;
        }

        // Рендерим список профилей с кнопками редактирования и удаления
        const listEl = document.getElementById('diplo-profile-list');
        if (!listEl) return;
        if (profiles.length === 0) {
            listEl.innerHTML = '<div style="color:#666;font-size:12px;text-align:center;">Нет сохранённых профилей</div>';
            return;
        }
        listEl.innerHTML = '';
        profiles.forEach((p, index) => {
            const item = document.createElement('div');
            item.className = 'diplo-profile-item';
            item.innerHTML = `
                <span class="diplo-profile-name" title="Нажмите для редактирования"
                    style="cursor:pointer;">${p.lastname} ${p.firstname}</span>
                <div style="display:flex;gap:4px;">
                    <button class="diplo-edit-btn" data-index="${index}" title="Редактировать">✎</button>
                    <button class="diplo-delete-btn" data-index="${index}" title="Удалить">✕</button>
                </div>
            `;
            listEl.appendChild(item);
        });

        // Кнопки редактирования
        listEl.querySelectorAll('.diplo-edit-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const idx = parseInt(e.target.dataset.index);
                setEditMode(idx, profiles[idx]);
                // Прокрутить вниз к форме
                document.getElementById('diplo-form-label').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            });
        });

        // Кнопки удаления
        listEl.querySelectorAll('.diplo-delete-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const idx = parseInt(e.target.dataset.index);
                chrome.storage.local.get(['diplo_profiles'], (res) => {
                    const profs = res.diplo_profiles || [];
                    if (idx === parseInt(savedIdx)) {
                        chrome.storage.local.remove('diplo_selected_profile');
                    }
                    // Если удаляем редактируемый — выходим из режима
                    if (idx === editingIndex) setEditMode(-1, null);
                    profs.splice(idx, 1);
                    chrome.storage.local.set({ diplo_profiles: profs }, loadProfiles);
                });
            });
        });
    });
}

// Сохраняем выбранный профиль при изменении селекта
profileSelect.addEventListener('change', () => {
    const val = profileSelect.value;
    if (val === '') {
        chrome.storage.local.remove('diplo_selected_profile');
    } else {
        chrome.storage.local.set({ diplo_selected_profile: val });
    }
});

document.getElementById('diplo-save-profile').addEventListener('click', () => {
    const rawEmail = document.getElementById('d-email').value.trim();
    const profile = {
        lastname: document.getElementById('d-lastname').value.trim(),
        firstname: document.getElementById('d-firstname').value.trim(),
        email: rawEmail.includes('@') ? rawEmail : (rawEmail ? rawEmail + '@gmail.com' : ''),
        passport: document.getElementById('d-passport').value.trim(),
        phone: (() => { const p = document.getElementById('d-phone').value.trim(); return p && !p.startsWith('993') ? '993' + p : p; })()
    };

    if (!profile.lastname) {
        alert("Lastname is required!");
        return;
    }

    chrome.storage.local.get(['diplo_profiles'], (result) => {
        const profiles = result.diplo_profiles || [];
        if (editingIndex >= 0) {
            // Режим редактирования
            profiles[editingIndex] = profile;
            chrome.storage.local.set({ diplo_profiles: profiles }, () => {
                setEditMode(-1, null);
                loadProfiles();
            });
        } else {
            // Режим создания
            profiles.push(profile);
            chrome.storage.local.set({ diplo_profiles: profiles }, () => {
                loadProfiles();
                document.querySelector('[data-target="control-panel"]').click();
            });
        }
    });
});

document.getElementById('diplo-cancel-edit').addEventListener('click', () => {
    setEditMode(-1, null);
});

document.getElementById('diplo-clear-profiles').addEventListener('click', () => {
    if (confirm("Delete all profiles?")) {
        chrome.storage.local.set({ diplo_profiles: [] }, loadProfiles);
    }
});

loadProfiles();

// --- Auto-Fill Logic ---

document.getElementById('diplo-autofill-btn').addEventListener('click', () => {
    const idx = profileSelect.value;
    if (idx === "") {
        alert("Please select a profile first.");
        return;
    }

    chrome.storage.local.get(['diplo_profiles'], (result) => {
        const profiles = result.diplo_profiles || [];
        const p = profiles[idx];
        if (p) {
            performAutoFill(p);
        }
    });
});

function performAutoFill(profile) {
    let filledCount = 0;

    // Heuristic: Find inputs by looking at their associated labels or surrounding text
    const labels = Array.from(document.getElementsByTagName('label'));
    const allInputs = Array.from(document.getElementsByTagName('input'));

    function setVal(input, value) {
        if (!input || !value) return;
        input.value = value;
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('change', { bubbles: true }));
        input.dispatchEvent(new Event('blur', { bubbles: true }));
        filledCount++;
    }

    // Map of keywords to profile fields
    const fieldMap = [
        { keys: ['фамилия', 'nachname', 'lastname', 'familienname'], val: profile.lastname },
        { keys: ['имя', 'vorname', 'firstname', 'given name'], val: profile.firstname },
        { keys: ['почта', 'mail', 'e-mail'], val: profile.email },
        { keys: ['повтор', 'wiederhol', 'repeat'], val: profile.email },
        { keys: ['паспорт', 'passport', 'passnummer', 'reisedokument'], val: profile.passport },
        { keys: ['телефон', 'phone', 'telefon', 'handy', 'mobile'], val: profile.phone }
    ];

    // Method 1: Check inputs with ID matching 'for' attribute of labels
    labels.forEach(label => {
        const labelText = label.innerText.toLowerCase();
        const targetId = label.getAttribute('for');

        fieldMap.forEach(field => {
            if (field.keys.some(k => labelText.includes(k))) {
                if (targetId) {
                    const input = document.getElementById(targetId);
                    setVal(input, field.val);
                } else {
                    // Method 2: Input inside label
                    const input = label.querySelector('input');
                    setVal(input, field.val);
                }
            }
        });
    });

    // Method 3: Traverse inputs and check nearby text (e.g. table cells)
    // If Method 1 missed specific fields (like Passport often is tricky)
    if (filledCount < 3) {
        // Fallback: Scan all inputs and look at their parent's text content or previous sibling
        allInputs.forEach(input => {
            if (input.type === 'hidden' || input.type === 'submit' || input.type === 'checkbox') return;

            // Get surrounding text
            const parentText = input.parentElement ? input.parentElement.innerText.toLowerCase() : "";
            const grandParentText = input.parentElement && input.parentElement.parentElement ? input.parentElement.parentElement.innerText.toLowerCase() : "";

            const contextText = parentText + " " + grandParentText;

            fieldMap.forEach(field => {
                // Only fill if empty to avoid overwriting correct fills from Method 1
                if (input.value === "" && field.keys.some(k => contextText.includes(k))) {
                    setVal(input, field.val);
                }
            });
        });
    }

    statusBox.innerText = `Filled ${filledCount} fields`;
}

// --- Auto-Refresh Logic ---

const refreshToggle = document.getElementById('diplo-auto-refresh');
let refreshTimer = null;

// Restore refresh state
chrome.storage.local.get(['autoRefresh'], (res) => {
    if (res.autoRefresh) {
        refreshToggle.checked = true;
        startRefresh();
    }
});

refreshToggle.addEventListener('change', (e) => {
    const isChecked = e.target.checked;
    chrome.storage.local.set({ autoRefresh: isChecked });
    if (isChecked) {
        startRefresh();
    } else {
        stopRefresh();
    }
});

function startRefresh() {
    // If we detect a form, we probably shouldn't refresh
    if (document.querySelector('form') && document.body.innerText.includes('soyad')) {
        // 'soyad' or 'nachname' usually implies the booking form is open
        // BUT user might be on Category list waiting for slots
        // Heuristic: If we see inputs for Firstname/Lastname, STOP refreshing.
        if (document.querySelector('input[type="text"]')) {
            statusBox.innerText = "Form detected! Refresh stopped.";
            statusBox.className = "diplo-status stopped";
            chrome.storage.local.set({ autoRefresh: false });
            refreshToggle.checked = false;
            return;
        }
    }

    statusBox.innerText = "Reloading in ~3s...";
    statusBox.className = "diplo-status refreshing";

    refreshTimer = setTimeout(() => {
        window.location.reload();
    }, 2000 + Math.random() * 2000);
}

function stopRefresh() {
    clearTimeout(refreshTimer);
    statusBox.innerText = "Auto-refresh stopped";
    statusBox.className = "diplo-status stopped";
}

// --- Горячая клавиша Alt+F для автозаполнения ---
document.addEventListener('keydown', (e) => {
    // Автозаполнение (Alt+F)
    if (e.altKey && e.key === 'f') {
        e.preventDefault();
        const idx = profileSelect.value;
        if (idx === "") {
            statusBox.innerText = "Выберите профиль!";
            statusBox.className = "diplo-status stopped";
            return;
        }
        chrome.storage.local.get(['diplo_profiles'], (result) => {
            const profiles = result.diplo_profiles || [];
            const p = profiles[idx];
            if (p) {
                performAutoFill(p);
                statusBox.innerText = `[Alt+F] Заполнено`;
            }
        });
    }

    // Решение капчи (Alt+C)
    if (e.altKey && e.key === 'c') {
        e.preventDefault();
        solveCaptcha();
    }
});

// --- Автоматическое решение капчи (CapSolver) ---
async function solveCaptcha() {
    statusBox.innerText = "⏳ Решаем капчу...";
    statusBox.className = "diplo-status refreshing";

    let base64Image = null;

    // 1. СПЕЦИФИКА DIPLO: Капча может быть `<div>` со стилем `background-image: url('data:image/jpg;base64,...')`
    const captchaDivs = Array.from(document.querySelectorAll('captcha div[style*="base64"]'));
    if (captchaDivs.length > 0) {
        const bgStyle = captchaDivs[0].style.backgroundImage;
        // Извлекаем base64 строку из `url('data:image/jpg;base64,....')`
        const match = bgStyle.match(/base64,([^"']+)/);
        if (match && match[1]) {
            base64Image = match[1];
        }
    }

    // 2. Если это не div с фоном, ищем обычный <img>
    if (!base64Image) {
        const allImgs = Array.from(document.querySelectorAll('img'));
        let captchaImg = null;

        // Ищем по точным признакам в src или id
        captchaImg = allImgs.find(img => {
            if (img.src && img.src.toLowerCase().includes('captcha')) return true;
            if (img.id && img.id.toLowerCase().includes('captcha')) return true;
            if (img.className && typeof img.className === 'string' && img.className.toLowerCase().includes('captcha')) return true;
            if (img.alt && img.alt.toLowerCase().includes('captcha')) return true;
            return false;
        });

        // Если не нашли — берём по размерам
        if (!captchaImg) {
            captchaImg = allImgs.find(img => {
                const src = img.src ? img.src.toLowerCase() : '';
                if (src.includes('logo') || src.includes('header') || src.includes('banner') || src.includes('icon')) {
                    return false;
                }
                const w = img.width || img.naturalWidth || img.clientWidth || img.getBoundingClientRect().width;
                const h = img.height || img.naturalHeight || img.clientHeight || img.getBoundingClientRect().height;
                return w >= 100 && w <= 600 && h >= 30 && h <= 200;
            });
        }

        if (captchaImg) {
            try {
                const canvas = document.createElement('canvas');
                canvas.width = captchaImg.width || captchaImg.naturalWidth;
                canvas.height = captchaImg.height || captchaImg.naturalHeight;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(captchaImg, 0, 0);
                // Получаем base64 без префикса "data:image/png;base64,"
                base64Image = canvas.toDataURL('image/png').split(',')[1];
            } catch (e) {
                console.error("Ошибка при рисовании капчи на canvas: ", e);
            }
        }
    }

    if (!base64Image) {
        statusBox.innerText = "❌ Изображение капчи не распознано!";
        statusBox.className = "diplo-status stopped";
        return;
    }

    try {
        // 3. Отправляем во FreeCaptchaBypass через фоновый скрипт (обход CORS)
        const apiKey = "02a98db50c2f93228ba34c0d6ace3a82";
        statusBox.innerText = "⏳ Отправка в FreeCaptchaBypass...";

        chrome.runtime.sendMessage({
            action: "solveCaptcha",
            apiKey: apiKey,
            base64Image: base64Image
        }, (response) => {
            if (chrome.runtime.lastError) {
                console.error("Communication error:", chrome.runtime.lastError);
                statusBox.innerText = "❌ Ошибка вызова фонового скрипта";
                statusBox.className = "diplo-status stopped";
                return;
            }

            if (!response || !response.success) {
                statusBox.innerText = "❌ " + (response ? response.error : "Неизвестная ошибка API");
                statusBox.className = "diplo-status stopped";
                return;
            }

            const solvedText = response.text;

            // 5. Ищем поле ввода капчи и вставляем
            let targetInput = document.querySelector('input[name="captchaText"]') || document.querySelector('#captchaText');

            // Если по ID и Name не нашли — ищем самое вероятное пустое текстовое поле (обычно оно одно перед кнопкой)
            if (!targetInput) {
                const allInputs = Array.from(document.querySelectorAll('input[type="text"]')).filter(el => {
                    const style = window.getComputedStyle(el);
                    return style.display !== 'none' && style.visibility !== 'hidden' && !el.disabled;
                });

                // Берём последнее текстовое поле на странице (так как капча всегда внизу перед кнопкой "Вперёд")
                if (allInputs.length > 0) {
                    targetInput = allInputs[allInputs.length - 1];
                }
            }

            if (targetInput) {
                targetInput.value = solvedText;
                targetInput.dispatchEvent(new Event('input', { bubbles: true }));
                targetInput.dispatchEvent(new Event('change', { bubbles: true }));

                statusBox.innerText = `✅ Капча: ${solvedText}`;
                statusBox.className = "diplo-status refreshing"; // зеленый

                // Автоматически нажимаем кнопку "Вперед" (или "Weiter") через полсекунды
                setTimeout(() => {
                    const forwardBtn = document.querySelector('input[type="submit"][value="Вперед"]') ||
                        document.querySelector('input[name="action:appointment_showMonth"]') ||
                        document.querySelector('input[type="submit"][value="Weiter"]');
                    if (forwardBtn) {
                        forwardBtn.click();
                    }
                }, 500);

            } else {
                statusBox.innerText = `Решено: ${solvedText}, но поле ввода не найдено`;
                statusBox.className = "diplo-status stopped";
            }
        });

    } catch (err) {
        console.error("Ошибка при решении капчи:", err);
        statusBox.innerText = "❌ Ошибка скрипта капчи";
        statusBox.className = "diplo-status stopped";
    }
}
