function debounce(func, timeout = 250) {
    let timer;
    return (...args) => {
        clearTimeout(timer);
        timer = setTimeout(() => {
            func.apply(this, args);
        }, timeout);
    };
}

let modes = null;

async function initAvailableModes() {
    if (modes) {
        return;
    }
    getAvailableModes().then(m => modes = m)
}


let delayBeforeReload = 500;
let pageRefreshRate = 1000;

let refreshPageTimeoutId;


/**
 *
 * @type {HTMLInputElement}
 */
const pageRefreshRateInput = document.getElementById("page-refresh-rate");
pageRefreshRateInput.value = pageRefreshRate + "";
pageRefreshRateInput.addEventListener("change", e => {
    pageRefreshRate = parseInt(e.target.value);
    console.debug("Updated Refresh Rate: ", pageRefreshRate)
})

/**
 *
 * @type {HTMLInputElement}
 */
const checkboxAutoReloadInput = document.getElementById("auto-refresh-data");
checkboxAutoReloadInput.addEventListener("change", e => {
    if (e.target.checked) {
        refreshPageData();
    } else {
        clearTimeout(refreshPageTimeoutId);
    }
})

/**
 *
 * @type {HTMLInputElement}
 */
const reloadDelayInput = document.getElementById("update-reload-delay");
reloadDelayInput.value = delayBeforeReload + "";
reloadDelayInput.addEventListener("change", e => {
    delayBeforeReload = parseInt(e.target.value);
    console.debug("Updated Delay Before Reload: ", delayBeforeReload)
})

const modules = document.getElementById("modules");


/**
 *
 * @param id { Number }
 * @param ledCount { Number }
 * @param add { boolean }
 */
function updateModuleCount(id, ledCount, add) {
    if (ledCount <= 0 && add) {
        console.error("Cannot add a Module with no LEDs. Module Id: ", id);
        return
    }

    console.debug(`${add ? "Adding" : "Deleting"} Module ${id}, LedCount ${ledCount}`)
    apiPost("/init-leds", {id: id, count: ledCount, add: add})
        .then(res => {
            console.log("Server response:", res)
            setTimeout(setUpInitial, delayBeforeReload)
        })
}

/**
 *
 * @param id { Number }
 * @param ledCount
 * @param mode
 * @param primaryColor
 * @param secondaryColor
 * @param colorFlags
 * @param frequency
 * @param duration
 * @param brightness { Number }
 * @returns {HTMLDivElement}
 */
function createModule(id, ledCount, mode, primaryColor, secondaryColor, colorFlags, frequency, duration, brightness = 0) {
    const div = document.createElement('div');
    div.className = "module led";
    div.id = `module${id}`;

    div.innerHTML = `
        <h2>${id === 0 ? "Center" : `Module ${id}`}</h2>
        <label>Leds: 
            <input type="number" value="${ledCount}" ${id === 0 ? 'readonly' : 'min="1" max="50"'} onchange="updateModuleCount(${id}, parseInt(this.value), true)">
        </label>
        
        <label for="select${id}">Mode:</label>
        <select onchange="handleInputChange(${id})" id="select${id}">
            ${modes.map(m => `<option value="${m.value}" ${m.value == mode ? 'selected' : ''}>${m.text}</option>`).join('')}
        </select>

        <div class="control-group" data-type="p">
            <label>Primary: <input type="color" value="${primaryColor}" oninput="debouncedUpdate(${id})"></label>
        </div>
        <div class="control-group" data-type="s">
            <label>Secondary: <input type="color" value="${secondaryColor}" oninput="debouncedUpdate(${id})"></label>
        </div>
        <div class="control-group" data-type="flags">
            <label>Flags: <input type="number" value="${colorFlags}" oninput="debouncedUpdate(${id})"></label>
        </div>
        <div class="control-group" data-type="f">
            <label>Frequency: <input type="range" min="0" max="30" value="${frequency}" oninput="debouncedUpdate(${id})"></label>
        </div>
        <div class="control-group" data-type="d">
            <label>Duration: <input type="range" min="0" max="10" value="${duration}" oninput="debouncedUpdate(${id})"></label>
        </div>

        ${id === 0 ?
        `<label class="brightness-label">Brightness: 
                <input type="range" min="10" max="255" value="${brightness}" oninput="debouncedBrightness(this.value)">
            </label>` :
        `<button class="delete-btn" onclick="updateModuleCount(${id}, 0, false)">Delete</button>`
    }
    `;

    setTimeout(() => onModeSelectChange(mode, id), 0);
    return div;
}

/**
 * @param idButton { "left" | "right" }
 * @param idElementToAdd { Number }
 * @returns {HTMLDivElement}
 */
function createAddButton(idButton, idElementToAdd) {
    const div = document.createElement("div");
    div.className = "add module"; // Added a specific class for styling

    // Create the LED count input
    const inputId = `add-count-${idButton}`;
    div.innerHTML = `
        <h2>Add ${idButton === 'left' ? 'Left' : 'Right'}</h2>
        <label for="${inputId}">Leds:
                <input type="number" id="${inputId}" value="1" min="1" max="100" inputmode="numeric">
        </label>
        <button id="add-${idButton}">+</button>
    `;

    // Attach the click event
    const button = div.querySelector('button');
    const input = div.querySelector('input');

    button.onclick = () => {
        const count = parseInt(input.value) || 1;
        updateModuleCount(idElementToAdd, count, true);
    };

    return div;
}

function intToHexColor(num) {
    if (!Number.isInteger(num) || num < 0 || num > 0xFFFFFF) {
        throw new Error("Input must be an integer between 0 and 16777215 (0xFFFFFF).");
    }

    return "#" + num.toString(16).padStart(6, "0");
}

const debouncedUpdate = debounce((id, all = false) => handleInputChange(id, all));
const debouncedBrightness = debounce((val) => apiPost("/set-brightness", {brightness: parseInt(val)}));

function handleInputChange(id, all = false) {
    const mod = document.getElementById(`module${id}`);
    const modeVal = mod.querySelector('select').value;

    // Update visibility immediately
    onModeSelectChange(modeVal, id);

    const payload = {
        id: all ? "all" : id,
        mode: parseInt(modeVal),
        primary: parseInt(mod.querySelector('[data-type="p"] input').value.slice(1), 16),
        secondary: parseInt(mod.querySelector('[data-type="s"] input').value.slice(1), 16),
        colorFlags: parseInt(mod.querySelector('[data-type="flags"] input').value),
        frequency: parseInt(mod.querySelector('[data-type="f"] input').value),
        duration: parseInt(mod.querySelector('[data-type="d"] input').value),
    };

    apiPost("/set-mode", payload);

    if (all || id === 0) {
        setTimeout(setUpInitial, delayBeforeReload)
    }

}

function onModeSelectChange(modeValue, moduleId) {
    const mode = modes.find(m => m.value == modeValue);
    const container = document.getElementById(`module${moduleId}`);
    if (!container) return;

    // Toggle visibility based on the 'fields' array in the modes object
    container.querySelectorAll('.control-group').forEach(el => {
        const fieldType = el.dataset.type;
        el.classList.toggle('hidden', !mode.fields.includes(fieldType));
    });
}


let getDisplayInfoError = {
    status: null,
    message: null
}


async function setUpInitial() {
    initAvailableModes().then(() => {
        getLedDisplayInfo((err) => getDisplayInfoError = err)
            .then(displayInfo => {
                setupMainModule(displayInfo);

                modules.innerHTML = "";

                const dataTop = displayInfo.dataTop;
                modules.appendChild(createModule(0, displayInfo.ledTop, displayInfo.modeTop, intToHexColor(dataTop.primary), intToHexColor(dataTop.sec), dataTop.flags, dataTop.f, dataTop.d, displayInfo.brightness))


                if (displayInfo.ledsLeft) {
                    for (let i = 0; i < displayInfo.ledsLeft.length; i++) {
                        const dataLeft = displayInfo.modeDatasLeft[i];
                        modules.children[0].before(createModule(-(i + 1), displayInfo.ledsLeft[i], displayInfo.modesLeft[i], intToHexColor(dataLeft.primary), intToHexColor(dataLeft.sec), dataLeft.flags, dataLeft.f, dataLeft.d))
                    }
                    modules.children[0].before(createAddButton("left", -(displayInfo.ledsLeft.length + 1)));
                } else {
                    modules.children[0].before(createAddButton("left", -1));
                }

                if (displayInfo.ledsRight) {
                    for (let i = 0; i < displayInfo.ledsRight.length; i++) {
                        const dataRight = displayInfo.modeDatasRight[i];
                        modules.children[modules.children.length - 1].after(createModule(i + 1, displayInfo.ledsRight[i], displayInfo.modesRight[i], intToHexColor(dataRight.primary), intToHexColor(dataRight.sec), dataRight.flags, dataRight.f, dataRight.d))
                    }
                    modules.appendChild(createAddButton("right", displayInfo.ledsRight.length + 1));
                } else {
                    modules.appendChild(createAddButton("right", 1));
                }
            }).catch(err => {
            console.error("Error Getting Initial Led Data", err);
            const divError = document.createElement("div");
            divError.classList = "module error";

            const p1 = document.createElement("p1");
            p1.innerText = "An Error occurred getting the Display Info";
            divError.appendChild(p1);

            const p2 = document.createElement("p");
            if (getDisplayInfoError.status && getDisplayInfoError.message) {
                p2.innerText = `${getDisplayInfoError.status}: ${getDisplayInfoError.message}`
            } else {
                p2.innerText = err.message
            }
            divError.appendChild(p2);

            if (modules.children[0]) {
                modules.children[0] = divError;
            } else {
                modules.appendChild(divError)
            }
            pageRefreshRate = 5000;
            pageRefreshRateInput.value = "5000";
        })
    })
}

setUpInitial();


function refreshPageData() {
    setUpInitial().then(() => {
        console.debug("Refreshing page Data...")
        console.debug("Page Refresh Rate: ", pageRefreshRate)

        refreshPageTimeoutId = setTimeout(() => refreshPageData(), pageRefreshRate);
    });
}


const pages = [document.getElementById("leds-all"), document.getElementById("leds-info"), document.getElementById("settings")]
const pagesTabs = [document.getElementById("leds-all-tab"), document.getElementById("leds-info-tab"), document.getElementById("settings-tab")]

/**
 *
 * @param newPageId { Number }
 */
function changePage(newPageId) {
    for (let i = 0; i < pages.length; i++) {
        pages[i].classList.add("hidden");
        pagesTabs[i].classList.remove("page-tab-active");
    }
    pages[newPageId].classList.remove("hidden");
    pagesTabs[newPageId].classList.add("page-tab-active");
}

const ssidInput = document.getElementById("change-wifi-ssid");
const wifiPWInput = document.getElementById("change-wifi-password");
const forceRestartInput = document.getElementById("force-restart");

function sendWifiUpdate() {
    const ssid = ssidInput.value;
    const pw = wifiPWInput.value;
    const restart = forceRestartInput.checked;

    console.debug(`Send Wifi Update (SSID: ${ssid}, PW:${pw}, ${restart ? "With Restart" : "Without Restart"})`)

    apiPost("/set-wifi", {
        ssid: ssid,
        password: pw,
        restart: restart
    })
}

const selectThemeInput = document.getElementById("select-theme-input");
selectThemeInput.addEventListener("change", e => {
    const link = document.getElementById('theme-style');
    const url = new URL(link.href);

    // Add a unique timestamp to the URL to bypass the cache
    url.searchParams.set('v', Date.now());
    if (e.target.value === "1") {
        link.href = "theme-amber.css";
    } else {
        link.href = "theme-blue.css";
    }
});

const selectConnectionTypeInput = document.getElementById("select-connection-type-input");
selectConnectionTypeInput.addEventListener("change", e => {
    apiPost("/set-connection-type", {connection_type: parseInt(e.target.value)})
        .then(e => console.debug("Updated Connection Type", e))
});

getSettingsData().then(d => {
    document.getElementById("wifi-ssid").innerText = d.ssid;
    document.getElementById("wifi-ip").innerText = d.ip;
    document.getElementById("wifi-device").innerText = d.name;
    document.getElementById("wifi-mac").innerText = d.mac;
}).catch(err => {
    console.error("Error fetching wifi data: ", err)
})

const selectForAllInput = document.getElementById("select-main");
const primaryColorForAllInput = document.getElementById("primary-color-main");
const secondaryColorForAllInput = document.getElementById("secondary-color-main");
const colorFlagsForAllInput = document.getElementById("color-flags-main");
const freqColorForAllInput = document.getElementById("frequency-main");
const durationColorForAllInput = document.getElementById("duration-main");
const brightnessAllInput = document.getElementById("brightness-main");


/**
 *
 * @param { LedDisplayInfo } displayInfo
 */
function setupMainModule(displayInfo) {
    selectForAllInput.innerHTML = ""
    for (let i = 0; i < modes.length; i++) {
        const m = modes[i];
        const opt = document.createElement("option");
        opt.value = m.value;
        opt.innerText = m.text;

        selectForAllInput.appendChild(opt);
    }
    const dataTop = displayInfo.dataTop;
    selectForAllInput.value = displayInfo.modeTop;
    primaryColorForAllInput.value = intToHexColor(dataTop.primary)
    secondaryColorForAllInput.value = intToHexColor(dataTop.sec)
    colorFlagsForAllInput.value = dataTop.flags
    freqColorForAllInput.value = dataTop.f
    durationColorForAllInput.value = dataTop.d
    brightnessAllInput.value = displayInfo.brightness


    setTimeout(() => onModeSelectChange(displayInfo.modeTop, "-main"), 0);
}