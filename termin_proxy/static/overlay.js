// Overlay Control Panel
console.log("Diplo Overlay Loaded");

(function () {
    // Styling for the overlay to ensure it fits the new content
    const style = document.createElement('style');
    style.innerHTML = `
        #diplo-overlay-panel {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            font-size: 14px;
            width: 300px;
        }
        #diplo-overlay-panel input[type="text"], #diplo-overlay-panel input[type="email"] {
            width: 100%;
            margin-bottom: 5px;
            padding: 4px;
            box-sizing: border-box;
            color: black;
        }
        #diplo-overlay-panel button {
            width: 100%;
            padding: 5px;
            margin-top: 5px;
            cursor: pointer;
            background: #4CAF50;
            color: white;
            border: none;
            border-radius: 4px;
        }
        #diplo-overlay-panel button.secondary {
            background: #555;
        }
        #diplo-overlay-panel .tabs {
            display: flex;
            margin-bottom: 10px;
            border-bottom: 1px solid #555;
        }
        #diplo-overlay-panel .tab {
            flex: 1;
            padding: 5px;
            text-align: center;
            cursor: pointer;
            background: #222;
        }
        #diplo-overlay-panel .tab.active {
            background: #444;
            font-weight: bold;
        }
        #diplo-overlay-panel .panel-section {
            display: none;
        }
        #diplo-overlay-panel .panel-section.active {
            display: block;
        }
    `;
    document.head.appendChild(style);

    // Create the overlay container
    const overlay = document.createElement('div');
    overlay.id = 'diplo-overlay-panel';
    overlay.innerHTML = `
        <div class="header">Diplo Control</div>
        <div class="content">
            <div class="tabs">
                <div class="tab active" data-target="controls">Controls</div>
                <div class="tab" data-target="profiles">Profiles</div>
            </div>

            <div id="controls" class="panel-section active">
                <label>
                    <input type="checkbox" id="auto-refresh-toggle"> Auto Refresh (2s)
                </label>
                <div id="status-msg">Ready</div>
                <hr style="border-color: #555;">
                <label>Select Profile to Fill:</label>
                <select id="fill-profile-select" style="width: 100%; margin-bottom: 5px; color: black;"></select>
                <button id="btn-autofill">Auto-Fill Form</button>
            </div>

            <div id="profiles" class="panel-section">
                <input type="text" id="p-lastname" placeholder="Фамилия (Lastname)">
                <input type="text" id="p-firstname" placeholder="Имя (Firstname)">
                <input type="text" id="p-email" placeholder="Email">
                <input type="text" id="p-passport" placeholder="Passport Number">
                <input type="text" id="p-phone" placeholder="Phone Number">
                <button id="btn-save-profile">Save Profile</button>
                <button id="btn-clear-profiles" class="secondary">Clear All</button>
            </div>
        </div>
    `;
    document.body.appendChild(overlay);

    // Tab Interface
    overlay.querySelectorAll('.tab').forEach(t => {
        t.addEventListener('click', () => {
            overlay.querySelectorAll('.tab').forEach(x => x.classList.remove('active'));
            overlay.querySelectorAll('.panel-section').forEach(x => x.classList.remove('active'));
            t.classList.add('active');
            document.getElementById(t.dataset.target).classList.add('active');
        });
    });

    // Profile Logic
    const lastnameInput = document.getElementById('p-lastname');
    const firstnameInput = document.getElementById('p-firstname');
    const emailInput = document.getElementById('p-email');
    const passportInput = document.getElementById('p-passport');
    const phoneInput = document.getElementById('p-phone');
    const saveBtn = document.getElementById('btn-save-profile');
    const clearBtn = document.getElementById('btn-clear-profiles');
    const profileSelect = document.getElementById('fill-profile-select');

    function loadProfiles() {
        const profiles = JSON.parse(localStorage.getItem('diplo_profiles') || '[]');
        profileSelect.innerHTML = '<option value="">-- Select --</option>';
        profiles.forEach((p, index) => {
            const opt = document.createElement('option');
            opt.value = index;
            opt.innerText = `${p.lastname} ${p.firstname}`;
            profileSelect.appendChild(opt);
        });
    }

    saveBtn.addEventListener('click', () => {
        const profile = {
            lastname: lastnameInput.value,
            firstname: firstnameInput.value,
            email: emailInput.value,
            passport: passportInput.value,
            phone: phoneInput.value
        };
        if (!profile.lastname) return alert("Lastname required");

        const profiles = JSON.parse(localStorage.getItem('diplo_profiles') || '[]');
        profiles.push(profile);
        localStorage.setItem('diplo_profiles', JSON.stringify(profiles));
        loadProfiles();
        alert("Profile Saved!");
        // Switch to controls
        overlay.querySelector('[data-target="controls"]').click();
    });

    clearBtn.addEventListener('click', () => {
        if (confirm("Clear all profiles?")) {
            localStorage.setItem('diplo_profiles', '[]');
            loadProfiles();
        }
    });

    loadProfiles();

    // Auto-Fill Logic
    document.getElementById('btn-autofill').addEventListener('click', () => {
        const idx = profileSelect.value;
        if (idx === "") return alert("Select a profile first");

        const profiles = JSON.parse(localStorage.getItem('diplo_profiles') || '[]');
        const p = profiles[idx];

        console.log("Filling with", p);

        // Helper to find input by label text
        function fillByLabel(labelText, value) {
            if (!value) return false;

            // Find all labels
            const labels = Array.from(document.querySelectorAll('label'));
            // Find the one containing text (case insensitive)
            const label = labels.find(l => l.innerText.toLowerCase().includes(labelText.toLowerCase()));

            if (label) {
                // Try getting 'for' attribute
                const forId = label.getAttribute('for');
                if (forId) {
                    const input = document.getElementById(forId);
                    if (input) {
                        input.value = value;
                        input.dispatchEvent(new Event('input', { bubbles: true }));
                        input.dispatchEvent(new Event('change', { bubbles: true }));
                        return true;
                    }
                }
                // Try finding input inside label
                const inputInLabel = label.querySelector('input');
                if (inputInLabel) {
                    inputInLabel.value = value;
                    inputInLabel.dispatchEvent(new Event('input', { bubbles: true }));
                    inputInLabel.dispatchEvent(new Event('change', { bubbles: true }));
                    return true;
                }
                // Try finding input immediately after label (common in table layouts or block layouts)
                // Use a standard traversal to find the next input
                let node = label;
                let depth = 0;
                while (node && depth < 5) {
                    node = node.nextElementSibling;
                    if (node) {
                        if (node.tagName === 'INPUT') {
                            node.value = value;
                            node.dispatchEvent(new Event('input', { bubbles: true }));
                            node.dispatchEvent(new Event('change', { bubbles: true }));
                            return true;
                        }
                        const nestedInput = node.querySelector('input');
                        if (nestedInput) {
                            nestedInput.value = value;
                            nestedInput.dispatchEvent(new Event('input', { bubbles: true }));
                            nestedInput.dispatchEvent(new Event('change', { bubbles: true }));
                            return true;
                        }
                    }
                    depth++;
                }

                // Special case for table cells (td)
                if (label.parentElement.tagName === 'TD') {
                    const nextTd = label.parentElement.nextElementSibling;
                    if (nextTd) {
                        const inputInTd = nextTd.querySelector('input');
                        if (inputInTd) {
                            inputInTd.value = value;
                            inputInTd.dispatchEvent(new Event('input', { bubbles: true }));
                            inputInTd.dispatchEvent(new Event('change', { bubbles: true }));
                            return true;
                        }
                    }
                }
            }
            return false;
        }

        // Attempt exact matches based on user description
        // Фамилия
        fillByLabel("Фамилия", p.lastname) || fillByLabel("Nachname", p.lastname);
        // Имя
        fillByLabel("Имя", p.firstname) || fillByLabel("Vorname", p.firstname);
        // Email
        fillByLabel("Электронная почта", p.email) || fillByLabel("E-Mail", p.email);
        // Repeat Email
        fillByLabel("Повторить", p.email) || fillByLabel("Wiederholen", p.email);

        // Custom fields - flexible matching
        // * Arza berjiniň pasport belgisi (Номер паспорта заявителя)
        fillByLabel("pasport", p.passport) || fillByLabel("Passport", p.passport) || fillByLabel("Номер паспорта", p.passport);

        // * Arza berjiniň telefon belgisi (Номер телефона заявителя)
        fillByLabel("telefon", p.phone) || fillByLabel("Mobile", p.phone) || fillByLabel("Номер телефона", p.phone);

        alert("Auto-fill attempted! Check fields.");
    });

    // Auto-refresh logic (modified to pause on form)
    let refreshInterval = null;
    const toggle = document.getElementById('auto-refresh-toggle');
    const statusMsg = document.getElementById('status-msg');

    if (localStorage.getItem('autoRefresh') === 'true') {
        toggle.checked = true;
        startRefresh();
    }

    toggle.addEventListener('change', (e) => {
        if (e.target.checked) {
            localStorage.setItem('autoRefresh', 'true');
            startRefresh();
        } else {
            localStorage.setItem('autoRefresh', 'false');
            stopRefresh();
        }
    });

    function startRefresh() {
        statusMsg.innerText = "Refreshing in 2s...";
        statusMsg.style.color = "green";
        refreshInterval = setTimeout(() => {
            // Only refresh if NO appointment form input is visible (safety check)
            // If we see specific inputs, we stop
            if (document.querySelector('input[name*="lastname"]') || document.body.innerText.includes("Фамилия:")) {
                statusMsg.innerText = "Form detected. Refresh paused.";
                toggle.checked = false;
                localStorage.setItem('autoRefresh', 'false');
                // Play sound?
                // const audio = new Audio('pixel-alert.mp3'); audio.play();
            } else {
                window.location.reload();
            }
        }, 2000 + Math.random() * 1000);
    }

    function stopRefresh() {
        statusMsg.innerText = "Stopped";
        statusMsg.style.color = "red";
        if (refreshInterval) clearTimeout(refreshInterval);
    }

})();
