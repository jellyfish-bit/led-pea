const locationURL = "http://192.168.178.79"

/**
 *
 * @param endpoint { String }
 * @param data
 * @returns {Promise<string>}
 */
async function apiPost(endpoint, data) {
    try {
        const response = await fetch(`${locationURL}${endpoint}`, {
            method: "POST",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify(data)
        });
        if (!response.ok) {
            throw new Error(`Server error: ${response.status}`);
        }
        return await response.text();
    } catch (err) {
        console.error(`API Error (${endpoint}): ${err}`);
    }
}

/**
 *
 * @returns {Promise<{ssid: String, ip: String, name: String, mac: String}>}
 */
async function getSettingsData() {
    const response = await fetch(`${locationURL}/get-settings`, {
        method: 'GET',
        headers: {
            'Accept': 'application/json'
        }
    });

    if (!response.ok) {
        throw new Error(`Failed to fetch Setting: ${response.status} ${response.statusText}`);
    }
    return await response.json();
}

/**
 * @typedef {Object} ModeData
 * @property {number} primary
 * @property {number} sec
 * @property {number} f
 * @property {number} d
 * @property {number} flags
 */

/**
 * @typedef {Object} LedDisplayInfo
 * @property {number} brightness
 * @property {number[]} ledsLeft
 * @property {number[]} modesLeft
 * @property {number[]} ledsRight
 * @property {number[]} modesRight
 * @property {number} ledTop
 * @property {number} modeTop
 * @property {ModeData} dataTop
 * @property {ModeData[]} modeDatasLeft
 * @property {ModeData[]} modeDatasRight
 */
/**
 * @returns {Promise<LedDisplayInfo>}
 */
async function getLedDisplayInfo(errorSetter) {
    const response = await fetch(`${locationURL}/display-info`, {
        method: 'GET',
        headers: {
            'Accept': 'application/json'
        }
    });

    if (!response.ok) {
        errorSetter({ status: response.status, message: (response.statusText) });
        throw new Error(`Failed to fetch display info: ${response.status} ${response.statusText}`);
    }
    return await response.json();
}

/**
 *
 * @returns {Promise<{ value: number | String, text: String, fields: String[] }[]>}
 */
async function getAvailableModes() {
    const response = await fetch(`${locationURL}/get-available-modes`, {
        method: 'GET',
        headers: {
            'Accept': 'application/json'
        }
    });

    if (!response.ok) {
        throw new Error(`Failed to fetch Available Modes: ${response.status} ${response.statusText}`);
    }
    return await response.json();
}