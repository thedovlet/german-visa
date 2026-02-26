chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === "solveCaptcha") {
        solveCaptchaApi(request.apiKey, request.base64Image)
            .then(solvedText => sendResponse({ success: true, text: solvedText }))
            .catch(error => sendResponse({ success: false, error: error.message }));
        return true; // indicates asynchronous response
    }
});

async function solveCaptchaApi(apiKey, base64Image) {
    const formData = new URLSearchParams();
    formData.append('key', apiKey);
    formData.append('method', 'base64');
    formData.append('body', base64Image);

    const inResponse = await fetch("https://freecaptchabypass.com/in.php", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: formData.toString()
    });

    const inText = await inResponse.text();

    if (!inText.startsWith("OK|")) {
        throw new Error("Ошибка загрузки капчи: " + inText);
    }

    const captchaId = inText.split("|")[1];

    // Ждем ответ (проверяем каждые 3 секунды)
    for (let i = 0; i < 20; i++) {
        await new Promise(resolve => setTimeout(resolve, 3000));

        const resResponse = await fetch(`https://freecaptchabypass.com/res.php?key=${apiKey}&action=get&id=${captchaId}`);
        const resText = await resResponse.text();

        if (resText.startsWith("OK|")) {
            return resText.split("|")[1];
        } else if (resText !== "CAPCHA_NOT_READY") {
            throw new Error("Ошибка решения: " + resText);
        }
    }

    throw new Error("Истекло время ожидания ответа сервера ('CAPCHA_NOT_READY')");
}
