// ==UserScript==
// @name         DASH Data Extractor (JSON Copy - single line)
// @namespace    http://tampermonkey.net/
// @version      2.4
// @description  Extract job data from DASH Slideboard and copy single-line JSON for Adobe Acrobat autofill (JobName + Date cleanup for MM/DD/YYYY only)
// @author       You
// @match        https://servpro.ngsapps.net/Enterprise/Module/Job/jJobSlideBoard.aspx*
// @grant        GM_setClipboard
// @grant        GM_addStyle
// @grant        unsafeWindow
// ==/UserScript==

(function () {
    'use strict';

    const ANCHOR_SELECTOR = '#ctl00_lblLogin';
    const BUTTON_ID = 'extractor-container';

    function findDataByLabel(labelText, parentSelector) {
        try {
            const parent = document.querySelector(parentSelector);
            if (!parent) return null;
            const divs = parent.querySelectorAll('div');
            for (let i = 0; i < divs.length; i++) {
                if (divs[i].textContent && divs[i].textContent.trim() === labelText) {
                    const next = divs[i].nextElementSibling;
                    if (!next) return null;
                    if (labelText === 'Email') {
                        const email = next.querySelector('a[href^="mailto:"]');
                        return email ? email.textContent.trim() : next.textContent.trim();
                    }
                    if (labelText === 'Total Estimates') {
                        const link = next.querySelector('a');
                        return link ? link.textContent.trim() : next.textContent.trim();
                    }
                    return next.textContent.trim();
                }
            }
            return null;
        } catch (e) {
            console.error(`[Extractor] Error finding label '${labelText}': ${e.message}`);
            return null;
        }
    }

    function showNotification(container, text) {
        const notif = document.createElement('div');
        notif.className = 'extractor-notification';
        notif.textContent = text;
        container.appendChild(notif);
        setTimeout(() => notif.remove(), 1600);
    }

    function extractData(container) {
        // 🔹 Capture Job Name (e.g. "2506-316305REC")
        const jobName = document.querySelector('#JobInfoPanel span.fontHeaderBold')?.innerText?.trim() || '';

        // 🔹 Capture standard panels
        const customerName = findDataByLabel('Customer', '#CustomerInformationPanel') || '';
        const email = findDataByLabel('Email', '#CustomerInformationPanel') || '';
        let lossAddress = findDataByLabel('Loss Address', '#CustomerInformationPanel') || '';
        if (lossAddress) lossAddress = lossAddress.replace(/\s*\n\s*/g, ', ').trim();

        const insuranceCompany = findDataByLabel('Insurance Carrier', '#DivisionExternalParticipantsPanel') || '';
        const claimNumber = findDataByLabel('Claim Number', '#ClaimInformationPanel') || '';
        let dateOfLoss = findDataByLabel('Date Of Loss', '#ClaimInformationPanel') || '';
        const lossType = findDataByLabel('Loss Type', '#ClaimInformationPanel') || '';
        const totalEstimates = findDataByLabel('Total Estimates', '#AccountingInformationPanel') || '';

        // 🔹 Extract only the date in MM/DD/YYYY format
        if (dateOfLoss) {
            const match = dateOfLoss.match(/\b\d{1,2}\/\d{1,2}\/\d{4}\b/);
            dateOfLoss = match ? match[0] : '';
        }

        // 🔹 Today's Date
        const td = new Date();
        const todaysDate = `${(td.getMonth() + 1).toString().padStart(2, '0')}/${td.getDate().toString().padStart(2, '0')}/${td.getFullYear()}`;

        // 🔹 Build JSON
        const data = {
            JobName: jobName,
            CustomerName: customerName,
            CustomerEmail: email,
            CustomerAddress: lossAddress,
            InsuranceCompany: insuranceCompany,
            ClaimNumber: claimNumber,
            DateOfLoss: dateOfLoss,
            TodaysDate: todaysDate,
            LossType: lossType,
            TotalEstimates: totalEstimates
        };

        // 🔹 Copy JSON as single line
        const jsonStr = JSON.stringify(data);
        GM_setClipboard(jsonStr);

        console.log('[Extractor] Copied compact JSON to clipboard:', jsonStr);
        showNotification(container, `✅ JSON copied (Job ${jobName || 'N/A'})`);
    }

    function addButton(targetElement) {
        if (document.getElementById(BUTTON_ID)) return;

        try {
            const parentRow = targetElement.closest('tr');
            if (!parentRow) return;

            const newRow = document.createElement('tr');
            newRow.id = BUTTON_ID + "_row";
            const newCell = document.createElement('td');
            newCell.style.textAlign = "right";
            newCell.style.paddingRight = "25px";
            const anchorTd = targetElement.closest('td');
            newCell.colSpan = anchorTd ? (anchorTd.colSpan || 1) : 1;

            const container = document.createElement('div');
            container.id = BUTTON_ID;

            const button = document.createElement('button');
            button.id = 'extractor-button';
            button.textContent = 'Copy Job Data (JSON)';
            button.onclick = (e) => {
                e.preventDefault();
                e.stopPropagation();
                extractData(container);
            };

            container.appendChild(button);
            newCell.appendChild(container);
            newRow.appendChild(newCell);
            parentRow.after(newRow);
        } catch (e) {
            console.error('[Extractor] Failed to add button:', e);
        }
    }

    GM_addStyle(`
        #${BUTTON_ID} { position: relative; display: inline-block; margin-top: 5px; margin-bottom: 5px; }
        #extractor-button {
            background-color: #007cb9; color: white; padding: 10px 16px; border: none; border-radius: 4px;
            font-weight: bold; font-size: 13px; cursor: pointer; font-family: "Open Sans", Arial, sans-serif;
        }
        #extractor-button:hover { background-color: #005a8a; }
        .extractor-notification {
            position: absolute; bottom: -20px; left: 0; right: 0; text-align: center; color: #007cb9;
            font-weight: bold; font-size: 12px; font-family: "Open Sans", Arial, sans-serif;
            animation: fadeout 1.6s ease-out forwards; pointer-events: none;
        }
        @keyframes fadeout { 0% { opacity: 1; transform: translateY(0); } 100% { opacity: 0; transform: translateY(24px); } }
    `);

    function mainLoop() {
        const anchor = document.querySelector(ANCHOR_SELECTOR);
        const buttonRow = document.getElementById(BUTTON_ID + "_row");
        if (anchor && !buttonRow) addButton(anchor);
        if (!anchor && buttonRow) buttonRow.remove();
    }

    setInterval(mainLoop, 500);
})();
