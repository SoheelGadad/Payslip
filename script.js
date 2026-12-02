let templateDocx = null;

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"];

function formatMonth(value) {
    if (!value) {
        return "";
    }
    const parts = value.split("-");
    const monthIndex = parseInt(parts[1], 10) - 1;
    if (!parts[0] || isNaN(monthIndex) || !MONTH_NAMES[monthIndex]) {
        return value;
    }
    return MONTH_NAMES[monthIndex] + " " + parts[0];
}

function safeFilePart(text, fallback) {
    var cleaned = String(text).replace(/[^A-Za-z0-9_-]+/g, "_").replace(/^_+|_+$/g, "");
    return cleaned || fallback;
}

function getMonthDays(value) {
    if (!value) {
        return 0;
    }
    var parts = value.split("-");
    var year = parseInt(parts[0], 10);
    var month = parseInt(parts[1], 10);
    if (isNaN(year) || isNaN(month)) {
        return 0;
    }
    return new Date(year, month, 0).getDate();
}

function countSundaysInMonth(value) {
    var total = getMonthDays(value);
    if (!total) {
        return 0;
    }
    var parts = value.split("-");
    var year = parseInt(parts[0], 10);
    var month = parseInt(parts[1], 10) - 1;
    var count = 0;
    for (var d = 1; d <= total; d++) {
        if (new Date(year, month, d).getDay() === 0) {
            count++;
        }
    }
    return count;
}

function refreshWorkingDays(updateWorkedDays) {
    var monthValue = document.getElementById('payMonth').value;
    var total = getMonthDays(monthValue);
        var off = parseFloat(document.getElementById('offDays').value);
        if (isNaN(off) || off < 0) {
            off = countSundaysInMonth(monthValue);
        }
    var working = total > 0 ? Math.max(0, total - off) : 26;
    var hint = document.getElementById('workingDaysHint');
    if (hint) {
        hint.textContent = total > 0
            ? 'Days in month: ' + total + ' · Working days: ' + Math.round(working)
            : '';
    }
    if (updateWorkedDays && total > 0) {
        document.getElementById('workedDays').value = Math.round(working);
    }
}

function syncOffDays() {
    var monthValue = document.getElementById('payMonth').value;
    document.getElementById('payMonthText').textContent = formatMonth(monthValue);
    document.getElementById('offDays').value = countSundaysInMonth(monthValue);
    refreshWorkingDays(true);
}

var REMEMBER_KEY = "payslipRememberedData";
var rememberFieldIds = [
    "empName", "empDesg", "empUan", "empEsi",
    "workedDays", "offDays", "otHours", "otRate",
    "hraAmount", "bonusAmount", "leaveAmount",
    "grossOverride", "pfOverride", "esiOverride", "payMonth"
];
var cookieSupport = null;

function cookiesAvailable() {
    if (cookieSupport !== null) {
        return cookieSupport;
    }
    try {
        document.cookie = "__payslip_probe=1; path=/; SameSite=Lax";
        cookieSupport = document.cookie.indexOf("__payslip_probe=1") !== -1;
        document.cookie = "__payslip_probe=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax";
    } catch (error) {
        cookieSupport = false;
    }
    return cookieSupport;
}

function readRememberedData() {
    if (cookiesAvailable()) {
        var prefix = REMEMBER_KEY + "=";
        var parts = document.cookie ? document.cookie.split("; ") : [];
        for (var i = 0; i < parts.length; i++) {
            if (parts[i].indexOf(prefix) === 0) {
                return decodeURIComponent(parts[i].substring(prefix.length));
            }
        }
        return "";
    }
    try {
        return sessionStorage.getItem(REMEMBER_KEY) || "";
    } catch (error) {
        return "";
    }
}

function writeRememberedData(json) {
    if (cookiesAvailable()) {
        try {
            document.cookie = REMEMBER_KEY + "=" + encodeURIComponent(json) + "; path=/; SameSite=Lax";
        } catch (error) {
            return;
        }
        return;
    }
    try {
        sessionStorage.setItem(REMEMBER_KEY, json);
    } catch (error) {}
}

function eraseRememberedData() {
    if (cookiesAvailable()) {
        try {
            document.cookie = REMEMBER_KEY + "=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax";
        } catch (error) {}
        return;
    }
    try {
        sessionStorage.removeItem(REMEMBER_KEY);
    } catch (error) {}
}

function saveRememberedData() {
    var box = document.getElementById("rememberData");
    if (!box || !box.checked) {
        return;
    }
    var data = {};
    for (var i = 0; i < rememberFieldIds.length; i++) {
        var element = document.getElementById(rememberFieldIds[i]);
        if (element) {
            data[rememberFieldIds[i]] = element.value;
        }
    }
    writeRememberedData(JSON.stringify(data));
}

function loadRememberedData() {
    var raw = readRememberedData();
    if (!raw) {
        return false;
    }
    var data;
    try {
        data = JSON.parse(raw);
    } catch (error) {
        return false;
    }
    if (!data || typeof data !== "object") {
        return false;
    }
    var restored = false;
    for (var i = 0; i < rememberFieldIds.length; i++) {
        var id = rememberFieldIds[i];
        if (typeof data[id] === "string") {
            var element = document.getElementById(id);
            if (element) {
                element.value = data[id];
                restored = true;
            }
        }
    }
    var box = document.getElementById("rememberData");
    if (box) {
        box.checked = restored;
    }
    return restored;
}

function toggleRememberData() {
    var box = document.getElementById("rememberData");
    if (box && box.checked) {
        saveRememberedData();
    } else {
        eraseRememberedData();
    }
}

function attachRememberListeners() {
    for (var i = 0; i < rememberFieldIds.length; i++) {
        var element = document.getElementById(rememberFieldIds[i]);
        if (!element || typeof element.addEventListener !== "function") {
            continue;
        }
        element.addEventListener("input", saveRememberedData);
        element.addEventListener("change", saveRememberedData);
    }
}

function calculatePayslip() {
    const workedDays = parseFloat(document.getElementById('workedDays').value);
    const otHours = parseFloat(document.getElementById('otHours').value);
    const otRateValue = parseFloat(document.getElementById('otRate').value);
    const otRate = isNaN(otRateValue) ? 0 : otRateValue;
    const standardDays = 26;

    const payMonthValue = document.getElementById('payMonth').value;
    const totalDays = getMonthDays(payMonthValue);
    const offDaysRaw = document.getElementById('offDays').value.trim();
    let offDays = offDaysRaw === "" ? countSundaysInMonth(payMonthValue) : parseFloat(offDaysRaw);
    if (isNaN(offDays) || offDays < 0) {
        alert("Please enter a valid number of off days.");
        return false;
    }
    const workingDaysInMonth = totalDays > 0 ? Math.round(totalDays - offDays) : standardDays;
    if (workingDaysInMonth <= 0) {
        alert("Off days must be less than the number of days in the selected month.");
        return false;
    }

    if (isNaN(workedDays) || workedDays < 0) {
        alert("Please enter a valid number of working days.");
        return false;
    }

    const baseBasic = 17472;
    const basePF = 1800;
    const lwf = 10;

    const hraAmount = parseFloat(document.getElementById('hraAmount').value);
    const bonusAmount = parseFloat(document.getElementById('bonusAmount').value);
    const leaveAmount = parseFloat(document.getElementById('leaveAmount').value);

    if (isNaN(hraAmount) || isNaN(bonusAmount) || isNaN(leaveAmount) ||
        hraAmount < 0 || bonusAmount < 0 || leaveAmount < 0) {
        alert("Please enter valid amounts for HRA, Bonus and Leave.");
        return false;
    }

    if (isNaN(otRate) || otRate < 0) {
        alert("Please enter a valid OT rate (0 or more).");
        return false;
    }

    const safeOtHours = isNaN(otHours) || otHours < 0 ? 0 : otHours;

    const earnedBasic = Math.round((baseBasic / workingDaysInMonth) * workedDays);
    const earnedHRA = Math.round((hraAmount / workingDaysInMonth) * workedDays);
    const earnedBonus = Math.round((bonusAmount / workingDaysInMonth) * workedDays);
    const earnedLeave = Math.round((leaveAmount / workingDaysInMonth) * workedDays);
    const earnedOT = Math.round(safeOtHours * otRate);

    let totalGross = earnedBasic + earnedHRA + earnedBonus + earnedLeave + earnedOT;

    const pfOverride = document.getElementById('pfOverride').value.trim();
    let pf = Math.round((basePF / workingDaysInMonth) * workedDays);
    if (pfOverride !== "") {
        const parsedPF = parseFloat(pfOverride);
        if (isNaN(parsedPF) || parsedPF < 0) {
            alert("Please enter a valid PF amount, or leave it blank to calculate it automatically.");
            return false;
        }
        pf = Math.round(parsedPF);
    }
    const fullMonthGross = baseBasic + hraAmount + bonusAmount + leaveAmount;

    const grossOverride = document.getElementById('grossOverride').value.trim();
    let effectiveFullMonthGross = fullMonthGross;
    if (grossOverride !== "") {
        const parsedGross = parseFloat(grossOverride);
        if (isNaN(parsedGross) || parsedGross < 0) {
            alert("Please enter a valid gross amount, or leave it blank to calculate it automatically.");
            return false;
        }
        effectiveFullMonthGross = Math.round(parsedGross);
        totalGross = effectiveFullMonthGross;
    }

    const esiOverride = document.getElementById('esiOverride').value.trim();

    let esi;
    if (esiOverride === "") {
        esi = workedDays >= workingDaysInMonth ? Math.round(effectiveFullMonthGross * 0.0075) : 0;
    } else {
        esi = parseFloat(esiOverride);
        if (isNaN(esi) || esi < 0) {
            alert("Please enter a valid ESI amount, or leave it blank to calculate it automatically.");
            return false;
        }
        esi = Math.round(esi);
    }

    const totalDed = pf + esi + lwf;
    const netWages = totalGross - totalDed;

    document.getElementById('outName').textContent = document.getElementById('empName').value;
    document.getElementById('outDesg').textContent = document.getElementById('empDesg').value;
    document.getElementById('outUan').textContent = document.getElementById('empUan').value;
    document.getElementById('outEsi').textContent = document.getElementById('empEsi').value;
    document.getElementById('outWorkedDays').textContent = workedDays;
    document.getElementById('outOtHours').textContent = safeOtHours;
    document.getElementById('payMonthText').textContent = formatMonth(document.getElementById('payMonth').value);

    document.getElementById('rateBasic').textContent = baseBasic;
    document.getElementById('rateHRA').textContent = Math.round(hraAmount);
    document.getElementById('rateBonus').textContent = Math.round(bonusAmount);
    document.getElementById('rateLeave').textContent = Math.round(leaveAmount);
    document.getElementById('rateOT').textContent = Math.round(otRate);
    document.getElementById('grossRate').textContent = Math.round(effectiveFullMonthGross);

    document.getElementById('earnBasic').textContent = earnedBasic;
    document.getElementById('earnHRA').textContent = earnedHRA;
    document.getElementById('earnBonus').textContent = earnedBonus;
    document.getElementById('earnLeave').textContent = earnedLeave;
    document.getElementById('earnOT').textContent = earnedOT;
    document.getElementById('totalGross').textContent = totalGross;

    document.getElementById('dedPF').textContent = pf;
    document.getElementById('dedESI').textContent = esi;
    document.getElementById('dedLWF').textContent = lwf;
    document.getElementById('totalDed').textContent = totalDed;

    document.getElementById('netWages').textContent = netWages;

    return true;
}

const CRC_TABLE = (function () {
    var table = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
        var c = n;
        for (var k = 0; k < 8; k++) {
            c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
        }
        table[n] = c >>> 0;
    }
    return table;
})();

function crc32(bytes) {
    var c = 0xFFFFFFFF;
    for (var i = 0; i < bytes.length; i++) {
        c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    }
    return (c ^ 0xFFFFFFFF) >>> 0;
}

function parseZip(bytes) {
    var view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    var eocd = -1;
    for (var i = bytes.length - 22; i >= 0; i--) {
        if (view.getUint32(i, true) === 0x06054b50) {
            eocd = i;
            break;
        }
    }
    if (eocd < 0) {
        throw new Error("not a valid .docx (zip) file");
    }

    var decoder = new TextDecoder();
    var total = view.getUint16(eocd + 10, true);
    var offset = view.getUint32(eocd + 16, true);
    var entries = [];

    for (var n = 0; n < total; n++) {
        if (offset + 46 > bytes.length) {
            throw new Error("corrupt zip directory");
        }
        if (view.getUint32(offset, true) !== 0x02014b50) {
            throw new Error("corrupt zip directory");
        }
        var nameLen = view.getUint16(offset + 28, true);
        var extraLen = view.getUint16(offset + 30, true);
        var commentLen = view.getUint16(offset + 32, true);
        entries.push({
            name: decoder.decode(bytes.subarray(offset + 46, offset + 46 + nameLen)),
            method: view.getUint16(offset + 10, true),
            crc: view.getUint32(offset + 16, true),
            compSize: view.getUint32(offset + 20, true),
            rawSize: view.getUint32(offset + 24, true),
            localOffset: view.getUint32(offset + 42, true)
        });
        offset += 46 + nameLen + extraLen + commentLen;
    }
    return entries;
}

function entryData(bytes, entry) {
    var view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (entry.localOffset + 30 > bytes.length) {
        throw new Error("corrupt zip entry: " + entry.name);
    }
    var nameLen = view.getUint16(entry.localOffset + 26, true);
    var extraLen = view.getUint16(entry.localOffset + 28, true);
    var start = entry.localOffset + 30 + nameLen + extraLen;
    return bytes.subarray(start, start + entry.compSize);
}

async function inflateRaw(bytes) {
    if (typeof DecompressionStream === "undefined") {
        throw new Error("this browser cannot read compressed .docx parts (needs DecompressionStream)");
    }
    var stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function entryBytes(bytes, entry) {
    var data = entryData(bytes, entry);
    return entry.method === 0 ? data : await inflateRaw(data);
}

function buildZip(entries) {
    var encoder = new TextEncoder();
    var parts = [];
    var central = [];
    var offset = 0;

    for (var i = 0; i < entries.length; i++) {
        var entry = entries[i];
        var nameBytes = encoder.encode(entry.name);
        var data = entry.comp;
        var crc = entry.crc;
        var rawSize = entry.rawSize;

        var local = new Uint8Array(30 + nameBytes.length);
        var localView = new DataView(local.buffer);
        localView.setUint32(0, 0x04034b50, true);
        localView.setUint16(4, 20, true);
        localView.setUint16(8, entry.method, true);
        localView.setUint16(12, 0x21, true);
        localView.setUint32(14, crc, true);
        localView.setUint32(18, data.length, true);
        localView.setUint32(22, rawSize, true);
        localView.setUint16(26, nameBytes.length, true);
        local.set(nameBytes, 30);
        parts.push(local, data);

        var record = new Uint8Array(46 + nameBytes.length);
        var recordView = new DataView(record.buffer);
        recordView.setUint32(0, 0x02014b50, true);
        recordView.setUint16(4, 20, true);
        recordView.setUint16(6, 20, true);
        recordView.setUint16(10, entry.method, true);
        recordView.setUint16(14, 0x21, true);
        recordView.setUint32(16, crc, true);
        recordView.setUint32(20, data.length, true);
        recordView.setUint32(24, rawSize, true);
        recordView.setUint16(28, nameBytes.length, true);
        recordView.setUint32(42, offset, true);
        record.set(nameBytes, 46);
        central.push(record);

        offset += local.length + data.length;
    }

    var centralSize = 0;
    for (var j = 0; j < central.length; j++) {
        centralSize += central[j].length;
    }

    var eocd = new Uint8Array(22);
    var eocdView = new DataView(eocd.buffer);
    eocdView.setUint32(0, 0x06054b50, true);
    eocdView.setUint16(8, entries.length, true);
    eocdView.setUint16(10, entries.length, true);
    eocdView.setUint32(12, centralSize, true);
    eocdView.setUint32(16, offset, true);

    return new Blob(parts.concat(central, [eocd]), {
        type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    });
}

function escXml(value) {
    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

var TEXT_RUN = /<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>|<w:t(?:\s[^>]*)?\/>/g;

function concatRuns(fragment) {
    var out = "";
    var match;
    TEXT_RUN.lastIndex = 0;
    while ((match = TEXT_RUN.exec(fragment)) !== null) {
        out += match[1] || "";
    }
    return out;
}

function replaceRuns(fragment, newText) {
    var first = true;
    return fragment.replace(TEXT_RUN, function () {
        if (first) {
            first = false;
            return '<w:t xml:space="preserve">' + escXml(newText) + "</w:t>";
        }
        return '<w:t xml:space="preserve"></w:t>';
    });
}

function rewriteParagraph(xml, marker, newText) {
    var paragraph = /<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g;
    return xml.replace(paragraph, function (block) {
        return concatRuns(block).indexOf(marker) === -1 ? block : replaceRuns(block, newText);
    });
}

function cellText(cell) {
    return concatRuns(cell);
}

async function loadTemplate(file) {
    var status = document.getElementById("templateStatus");
    status.classList.remove("error");

    if (!file) {
        return;
    }

    try {
        var bytes = new Uint8Array(await file.arrayBuffer());
        var entries = parseZip(bytes);
        var documentEntry = entries.filter(function (entry) {
            return entry.name === "word/document.xml";
        })[0];

        if (!documentEntry) {
            throw new Error("word/document.xml is missing, so this is not a Word document");
        }

        var xml = new TextDecoder().decode(await entryBytes(bytes, documentEntry));
        if (xml.indexOf("PAYSLIP") === -1 || xml.indexOf("NET WAGES") === -1) {
            throw new Error("this does not look like a payslip template");
        }

        templateDocx = bytes;
        status.textContent = "Template loaded: " + file.name;
    } catch (error) {
        templateDocx = null;
        status.textContent = "Template error: " + error.message;
        status.classList.add("error");
    }
}

async function buildPayslipFromTemplate(values) {
    var bytes = templateDocx;
    var entries = parseZip(bytes);
    var documentEntry = entries.filter(function (entry) {
        return entry.name === "word/document.xml";
    })[0];

    var xml = new TextDecoder().decode(await entryBytes(bytes, documentEntry));
    xml = rewriteParagraph(xml, "PAYSLIP FOR THE MONTH OF", "PAYSLIP FOR THE MONTH OF " + values.month);

    var cellPattern = /<w:tc(?:\s[^>]*)?>[\s\S]*?<\/w:tc>/g;
    var cells = [];
    var match;
    while ((match = cellPattern.exec(xml)) !== null) {
        cells.push(cellText(match[0]));
    }

    var updates = {};
    function put(index, text) {
        if (index >= 0 && index < cells.length) {
            updates[index] = text;
        } else {
            console.warn("template cell not found for value:", text);
        }
    }
    function find(predicate) {
        for (var i = 0; i < cells.length; i++) {
            if (predicate(cells[i].trim())) {
                return i;
            }
        }
        return -1;
    }

    function labelled(prefix) {
        return function (text) {
            return text.indexOf(prefix) === 0;
        };
    }

    put(find(labelled("NAME:")), "NAME: " + values.name);
    put(find(labelled("DESG:")), "DESG: " + values.desg);
    put(find(labelled("WORKED DAYS:")), "WORKED DAYS: " + values.workedDays);
    put(find(labelled("OT HOURS:")), "OT HOURS: " + values.otHours);
    put(find(labelled("ESI:")), "ESI: " + values.esiNo);
    put(find(labelled("UAN:")), "UAN: " + values.uan);

    values.earnings.forEach(function (earning) {
        var index = find(function (text) {
            return text === earning.label;
        });
        if (index < 0) {
            console.warn("template row not found:", earning.label);
            return;
        }
        put(index + 1, earning.rate);
        put(index + 2, earning.earned);
    });

    values.deductions.forEach(function (deduction) {
        var index = find(function (text) {
            return text === deduction.label;
        });
        if (index < 0) {
            console.warn("template row not found:", deduction.label);
            return;
        }
        put(index + 1, deduction.amount);
    });

    var grossIndex = find(function (text) {
        return text === "GROSS EARNINGS";
    });
    if (grossIndex >= 0) {
        put(grossIndex + 1, values.grossRate);
        put(grossIndex + 2, values.gross);
    } else {
        console.warn("template row not found:", "GROSS EARNINGS");
    }

    var totalDedIndex = find(function (text) {
        return text === "TOTAL DEDUCTIONS";
    });
    if (totalDedIndex >= 0) {
        put(totalDedIndex + 1, values.totalDed);
    } else {
        console.warn("template row not found:", "TOTAL DEDUCTIONS");
    }

    var netIndex = find(function (text) {
        return text === "NET WAGES";
    });
    if (netIndex >= 0) {
        put(netIndex + 1, values.net);
    } else {
        console.warn("template row not found:", "NET WAGES");
    }

    var cursor = 0;
    var replaced = 0;
    xml = xml.replace(cellPattern, function (cell) {
        var index = cursor++;
        if (!(index in updates)) {
            return cell;
        }
        replaced++;
        return replaceRuns(cell, updates[index]);
    });

    if (replaced === 0) {
        throw new Error("no payslip cells matched this template");
    }

    var raw = new TextEncoder().encode(xml);
    var output = entries.map(function (entry) {
        if (entry.name === "word/document.xml") {
            return {
                name: entry.name,
                method: 0,
                crc: crc32(raw),
                comp: raw,
                rawSize: raw.length
            };
        }
        return {
            name: entry.name,
            method: entry.method,
            crc: entry.crc,
            comp: entryData(bytes, entry),
            rawSize: entry.rawSize
        };
    });

    return { blob: buildZip(output), replaced: replaced, expected: Object.keys(updates).length };
}

async function saveDocx() {
    if (!templateDocx) {
        alert("Please load the payslip template (.docx) first.");
        return;
    }

    if (!calculatePayslip()) {
        return;
    }

    function val(id) {
        return document.getElementById(id).textContent.trim();
    }

    var values = {
        month: val("payMonthText"),
        name: val("outName"),
        workedDays: val("outWorkedDays"),
        esiNo: val("outEsi"),
        desg: val("outDesg"),
        otHours: val("outOtHours"),
        uan: val("outUan"),
        earnings: [
            { label: "Basic Salary", rate: val("rateBasic"), earned: val("earnBasic") },
            { label: "HRA", rate: val("rateHRA"), earned: val("earnHRA") },
            { label: "Bonus", rate: val("rateBonus"), earned: val("earnBonus") },
            { label: "Leave", rate: val("rateLeave"), earned: val("earnLeave") },
            { label: "Gratuity", rate: val("rateGratuity"), earned: val("earnGratuity") },
            { label: "OT wage", rate: val("rateOT"), earned: val("earnOT") }
        ],
        grossRate: val("grossRate"),
        gross: val("totalGross"),
        deductions: [
            { label: "PF", amount: val("dedPF") },
            { label: "ESI", amount: val("dedESI") },
            { label: "Others", amount: val("dedOthers") },
            { label: "Advance", amount: val("dedAdvance") },
            { label: "LWF", amount: val("dedLWF") },
            { label: "Misc", amount: val("dedMisc") }
        ],
        totalDed: val("totalDed"),
        net: val("netWages")
    };

    var result;
    try {
        result = await buildPayslipFromTemplate(values);
    } catch (error) {
        alert("Could not build the document: " + error.message);
        return;
    }

    if (result.replaced < result.expected) {
        console.warn("only " + result.replaced + " of " + result.expected + " template cells were updated");
    }

    var fileName = "Payslip_" +
        safeFilePart(values.name, "employee") + "_" +
        safeFilePart(values.month, "NA") + ".docx";

    var url = URL.createObjectURL(result.blob);
    var link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(function () {
        URL.revokeObjectURL(url);
    }, 1000);
}

function savePdf() {
    if (!calculatePayslip()) {
        return;
    }

    var name = safeFilePart(document.getElementById('empName').value, "employee");
    var month = safeFilePart(document.getElementById('payMonthText').textContent, "NA");
    var previousTitle = document.title;
    document.title = "Payslip_" + name + "_" + month;

    function restore() {
        document.title = previousTitle;
        window.removeEventListener("afterprint", restore);
    }

    window.addEventListener("afterprint", restore);
    window.print();
}

loadRememberedData();
document.getElementById('payMonthText').textContent = formatMonth(document.getElementById('payMonth').value);
refreshWorkingDays(false);
attachRememberListeners();
