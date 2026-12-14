// // async function send(){
// //
// //
// //     let input=document.getElementById("msg");
// //
// //     let text=input.value.trim();
// //
// //
// //     if(!text)
// //         return;
// //
// //
// //     const chat=document.getElementById("chat");
// //
// //
// //
// //     // сообщение пользователя
// //
// //     chat.innerHTML += `
// //
// //     <div class="message user">
// //
// //         <div class="bubble">
// //             ${text}
// //         </div>
// //
// //     </div>
// //
// //     `;
// //
// //
// //     input.value="";
// //
// //
// //     chat.scrollTop=chat.scrollHeight;
// //
// //
// //
// //     // индикатор
// //
// //     let loading=document.createElement("div");
// //
// //     loading.className="message bot";
// //
// //     loading.innerHTML=`
// //
// //         <div class="avatar">🤖</div>
// //
// //         <div class="bubble">
// //             Печатаю...
// //         </div>
// //
// //     `;
// //
// //
// //     chat.appendChild(loading);
// //
// //
// //
// //     try{
// //
// //
// //         let r=await fetch(
// //             "http://127.0.0.1:8000/chat",
// //             {
// //
// //             method:"POST",
// //
// //             headers:{
// //                 "Content-Type":"application/json"
// //             },
// //
// //
// //             body:JSON.stringify({
// //
// //                 message:text
// //
// //             })
// //
// //         });
// //
// //
// //
// //         let data=await r.json();
// //
// //
// //
// //         loading.remove();
// //
// //
// //
// //         let answer=data.text || data.answer || "Нет ответа";
// //
// //
// //
// //         // отделяем источник
// //
// //         let source="";
// //
// //
// //         let match=answer.match(
// //             /Источник:\s*(.*)/
// //         );
// //
// //
// //         if(match){
// //
// //             source=`
// //
// //             <div class="source">
// //             📌 Источник:
// //             <a href="${match[1]}" target="_blank">
// //             ${match[1]}
// //             </a>
// //             </div>
// //
// //             `;
// //
// //
// //             answer=
// //             answer.replace(
// //                 /Источник:\s*.*/,
// //                 ""
// //             );
// //
// //         }
// //
// //
// //
// //         chat.innerHTML += `
// //
// //         <div class="message bot">
// //
// //             <div class="avatar">
// //             🤖
// //             </div>
// //
// //
// //             <div class="bubble">
// //
// //                 ${answer}
// //
// //                 ${source}
// //
// //             </div>
// //
// //         </div>
// //
// //
// //         `;
// //
// //
// //
// //     }
// //
// //     catch(error){
// //
// //
// //         loading.remove();
// //
// //
// //         chat.innerHTML += `
// //
// //         <div class="message bot">
// //
// //         <div class="avatar">
// //         🤖
// //         </div>
// //
// //
// //         <div class="bubble">
// //         Ошибка подключения к серверу
// //         </div>
// //
// //
// //         </div>
// //
// //         `;
// //
// //     }
// //
// //
// //
// //     chat.scrollTop=chat.scrollHeight;
// //
// // }
//
//
// const API_URL = "http://127.0.0.1:8000/chat";
//
// const chat = document.getElementById("chat");
// const chatForm = document.getElementById("chatForm");
// const input = document.getElementById("msg");
// const sendButton = document.getElementById("sendButton");
// const clearChatButton = document.getElementById("clearChatButton");
// const suggestions = document.getElementById("suggestions");
//
// let isSending = false;
//
// function getCurrentTime() {
//     return new Intl.DateTimeFormat("ru-RU", {
//         hour: "2-digit",
//         minute: "2-digit",
//     }).format(new Date());
// }
//
// function scrollToBottom() {
//     chat.scrollTop = chat.scrollHeight;
// }
//
// function autoResizeInput() {
//     input.style.height = "auto";
//     input.style.height = `${Math.min(input.scrollHeight, 150)}px`;
// }
//
// function createMessageElement({
//     role,
//     text = "",
//     sourceUrl = "",
//     isError = false,
//     isTyping = false,
// }) {
//     const message = document.createElement("div");
//     message.className = [
//         "message",
//         role === "user" ? "user-message" : "bot-message",
//         isError ? "error-message" : "",
//     ]
//         .filter(Boolean)
//         .join(" ");
//
//     if (role === "bot") {
//         const avatar = document.createElement("div");
//         avatar.className = "avatar";
//         avatar.setAttribute("aria-hidden", "true");
//         avatar.textContent = "AI";
//         message.appendChild(avatar);
//     }
//
//     const content = document.createElement("div");
//     content.className = "message-content";
//
//     const bubble = document.createElement("div");
//     bubble.className = "bubble";
//
//     if (isTyping) {
//         const typing = document.createElement("div");
//         typing.className = "typing";
//         typing.setAttribute("aria-label", "Бот печатает");
//
//         for (let index = 0; index < 3; index += 1) {
//             typing.appendChild(document.createElement("span"));
//         }
//
//         bubble.appendChild(typing);
//     } else {
//         const answerText = document.createElement("div");
//         answerText.textContent = text;
//         bubble.appendChild(answerText);
//
//         if (sourceUrl) {
//             const sourceCard = document.createElement("div");
//             sourceCard.className = "source-card";
//
//             const label = document.createElement("div");
//             label.className = "source-label";
//             label.textContent = "Источник";
//
//             const link = document.createElement("a");
//             link.href = sourceUrl;
//             link.target = "_blank";
//             link.rel = "noopener noreferrer";
//             link.textContent = sourceUrl;
//
//             sourceCard.append(label, link);
//             bubble.appendChild(sourceCard);
//         }
//     }
//
//     const time = document.createElement("time");
//     time.className = "message-time";
//     time.textContent = getCurrentTime();
//
//     content.append(bubble, time);
//     message.appendChild(content);
//
//     return message;
// }
//
// function addMessage(options) {
//     const message = createMessageElement(options);
//     chat.appendChild(message);
//     scrollToBottom();
//     return message;
// }
//
// function removeSuggestions() {
//     if (suggestions) {
//         suggestions.remove();
//     }
// }
//
// function setSendingState(state) {
//     isSending = state;
//     input.disabled = state;
//     sendButton.disabled = state;
//
//     if (!state) {
//         input.focus();
//     }
// }
//
// function normalizeSourceUrl(rawValue) {
//     if (!rawValue) {
//         return "";
//     }
//
//     const value = rawValue.trim();
//
//     try {
//         const url = new URL(value);
//
//         if (!["http:", "https:"].includes(url.protocol)) {
//             return "";
//         }
//
//         return url.href;
//     } catch {
//         return "";
//     }
// }
//
// function parseAnswer(rawAnswer) {
//     const answer = String(rawAnswer ?? "").trim();
//
//     const sourcePattern =
//         /(?:Источник|Булак|Source)\s*:\s*(https?:\/\/[^\s]+)/i;
//
//     const match = answer.match(sourcePattern);
//
//     if (!match) {
//         return {
//             text: answer || "Сервер вернул пустой ответ.",
//             sourceUrl: "",
//         };
//     }
//
//     return {
//         text:
//             answer.replace(match[0], "").trim() ||
//             "Ответ получен. Подробности доступны в источнике.",
//         sourceUrl: normalizeSourceUrl(match[1]),
//     };
// }
//
// async function requestAnswer(message) {
//     const response = await fetch(API_URL, {
//         method: "POST",
//         headers: {
//             "Content-Type": "application/json",
//         },
//         body: JSON.stringify({
//             message,
//         }),
//     });
//
//     if (!response.ok) {
//         let details = "";
//
//         try {
//             const errorData = await response.json();
//             details =
//                 errorData.detail ||
//                 errorData.message ||
//                 errorData.error ||
//                 "";
//         } catch {
//             details = "";
//         }
//
//         throw new Error(
//             details || `Сервер вернул ошибку ${response.status}.`,
//         );
//     }
//
//     const data = await response.json();
//
//     return (
//         data.text ||
//         data.answer ||
//         data.message ||
//         data.response ||
//         ""
//     );
// }
//
// async function sendMessage(rawText) {
//     const text = rawText.trim();
//
//     if (!text || isSending) {
//         return;
//     }
//
//     removeSuggestions();
//     addMessage({
//         role: "user",
//         text,
//     });
//
//     input.value = "";
//     autoResizeInput();
//     setSendingState(true);
//
//     const typingMessage = addMessage({
//         role: "bot",
//         isTyping: true,
//     });
//
//     try {
//         const rawAnswer = await requestAnswer(text);
//         const { text: answerText, sourceUrl } = parseAnswer(rawAnswer);
//
//         typingMessage.remove();
//
//         addMessage({
//             role: "bot",
//             text: answerText,
//             sourceUrl,
//         });
//     } catch (error) {
//         typingMessage.remove();
//
//         addMessage({
//             role: "bot",
//             text:
//                 error instanceof Error
//                     ? error.message
//                     : "Не удалось подключиться к серверу.",
//             isError: true,
//         });
//
//         console.error("Chat request failed:", error);
//     } finally {
//         setSendingState(false);
//         scrollToBottom();
//     }
// }
//
// chatForm.addEventListener("submit", (event) => {
//     event.preventDefault();
//     sendMessage(input.value);
// });
//
// input.addEventListener("input", autoResizeInput);
//
// input.addEventListener("keydown", (event) => {
//     if (event.key === "Enter" && !event.shiftKey) {
//         event.preventDefault();
//         chatForm.requestSubmit();
//     }
// });
//
// document.querySelectorAll(".suggestion-chip").forEach((button) => {
//     button.addEventListener("click", () => {
//         sendMessage(button.textContent);
//     });
// });
//
// clearChatButton.addEventListener("click", () => {
//     const messages = chat.querySelectorAll(".message");
//
//     messages.forEach((message, index) => {
//         if (index !== 0) {
//             message.remove();
//         }
//     });
//
//     input.value = "";
//     autoResizeInput();
//     input.focus();
// });
//
// autoResizeInput();
// input.focus();




"use strict";

(() => {
    const MAX_MESSAGE_LENGTH = 2000;
    const MAX_STORED_MESSAGES = 50;
    const LANGUAGE_STORAGE_KEY = "kg-stat-language";
    const MESSAGE_STORAGE_KEY = "kg-stat-messages";
    const SESSION_STORAGE_KEY = "kg-stat-session";
    const ALLOWED_LANGUAGES = new Set(["ru", "kg"]);
    const ERROR_CODES = new Set([
        "unavailable",
        "timeout",
        "validation",
        "server",
        "badGateway",
        "gatewayTimeout",
        "invalidJson",
        "configuration",
        "unknown",
        "rateLimit",
        "busy",
    ]);

    const translations = {
        ru: {
            pageTitle: "KG Stat Assistant — статистика Кыргызстана",
            skipToInput: "Перейти к полю ввода",
            brandSubtitle: "Официальная статистика",
            newChat: "Новый чат",
            topicsTitle: "Популярные темы",
            capabilityTitle: "Что умеет ассистент",
            capabilityText:
                "Объясняет официальные показатели, помогает сравнивать данные и указывает источники.",
            dataSource: "Данные: stat.gov.kg",
            online: "Онлайн",
            inputLabel: "Введите вопрос",
            sendMessage: "Отправить сообщение",
            inputPlaceholder: "Задайте вопрос о статистике Кыргызстана…",
            disclaimer:
                "Ответы формируются автоматически. Проверяйте важные показатели по указанным официальным источникам.",
            welcomeTitle: "Статистика Кыргызстана — простым языком",
            welcomeText:
                "Задайте вопрос о населении, экономике, ценах, занятости и других официальных показателях.",
            source: "Источник",
            copy: "Копировать ответ",
            copied: "Ответ скопирован",
            copyFailed: "Не удалось скопировать ответ",
            retry: "Повторить",
            typing: "Ассистент формирует ответ",
            clearChat: "Очистить чат",
            clearConfirm: "Очистить текущую историю чата?",
            openMenu: "Открыть меню",
            closeMenu: "Закрыть меню",
            languageLabel: "Выбор языка",
            chatLabel: "Чат с ассистентом",
            emptyResponse: "Сервис вернул пустой ответ.",
            errors: {
                rateLimit: "Сервис ответов временно перегружен. Подождите немного и повторите вопрос — история сохранена.",
                busy: "Предыдущий вопрос ещё обрабатывается. Дождитесь ответа.",
                unavailable: "Не удалось подключиться к сервису. Проверьте соединение и попробуйте снова.",
                timeout: "Сервис отвечает слишком долго. Попробуйте отправить вопрос ещё раз.",
                validation: "Проверьте вопрос: он должен содержать от 1 до 2000 символов.",
                server: "На сервере произошла ошибка. Попробуйте позже.",
                badGateway: "Сервис статистики временно недоступен. Попробуйте позже.",
                gatewayTimeout: "Сервис статистики не успел ответить. Повторите попытку.",
                invalidJson: "Получен некорректный ответ от сервиса. Попробуйте ещё раз.",
                configuration: "Адрес сервиса не настроен. Обратитесь к администратору.",
                unknown: "Не удалось получить ответ. Попробуйте ещё раз.",
            },
            topics: [
                ["Население", "Расскажите об основных показателях населения Кыргызстана."],
                ["Экономика", "Какие основные показатели экономики Кыргызстана доступны?"],
                ["Цены", "Как менялись потребительские цены в Кыргызстане?"],
                ["Рынок труда", "Расскажите о занятости и безработице в Кыргызстане."],
                ["Образование", "Какие данные об образовании в Кыргызстане доступны?"],
            ],
            suggestions: [
                "Как изменилась численность населения Кыргызстана?",
                "Какая динамика инфляции за последние годы?",
                "Каков уровень занятости и безработицы?",
                "Как менялась средняя заработная плата?",
            ],
        },
        kg: {
            pageTitle: "KG Stat Assistant — Кыргызстандын статистикасы",
            skipToInput: "Суроо жазуу талаасына өтүү",
            brandSubtitle: "Расмий статистика",
            newChat: "Жаңы чат",
            topicsTitle: "Популярдуу темалар",
            capabilityTitle: "Ассистент эмне кыла алат",
            capabilityText:
                "Расмий көрсөткүчтөрдү түшүндүрөт, маалыматтарды салыштырууга жардам берет жана булактарды көрсөтөт.",
            dataSource: "Маалыматтар: stat.gov.kg",
            online: "Онлайн",
            inputLabel: "Суроо жазыңыз",
            sendMessage: "Билдирүүнү жөнөтүү",
            inputPlaceholder: "Кыргызстандын статистикасы жөнүндө суроо бериңиз…",
            disclaimer:
                "Жооптор автоматтык түрдө түзүлөт. Маанилүү көрсөткүчтөрдү көрсөтүлгөн расмий булактардан текшериңиз.",
            welcomeTitle: "Кыргызстандын статистикасы — жөнөкөй тилде",
            welcomeText:
                "Калк, экономика, баалар, жумуш менен камсыз кылуу жана башка расмий көрсөткүчтөр жөнүндө суроо бериңиз.",
            source: "Булак",
            copy: "Жоопту көчүрүү",
            copied: "Жооп көчүрүлдү",
            copyFailed: "Жоопту көчүрүү мүмкүн болгон жок",
            retry: "Кайра аракет кылуу",
            typing: "Ассистент жооп даярдап жатат",
            clearChat: "Чатты тазалоо",
            clearConfirm: "Учурдагы чат тарыхын тазалайсызбы?",
            openMenu: "Менюну ачуу",
            closeMenu: "Менюну жабуу",
            languageLabel: "Тилди тандоо",
            chatLabel: "Ассистент менен чат",
            emptyResponse: "Сервис бош жооп кайтарды.",
            errors: {
                rateLimit: "Жооп берүү кызматы убактылуу бош эмес. Бир аз күтүп, суроону кайталаңыз — тарых сакталды.",
                busy: "Мурунку суроо иштелип жатат. Жоопту күтүңүз.",
                unavailable: "Сервиске туташуу мүмкүн болгон жок. Байланышты текшерип, кайра аракет кылыңыз.",
                timeout: "Сервис өтө узак жооп берип жатат. Суроону кайра жөнөтүп көрүңүз.",
                validation: "Суроону текшериңиз: ал 1ден 2000ге чейин символ камтышы керек.",
                server: "Серверде ката кетти. Кийинчерээк кайра аракет кылыңыз.",
                badGateway: "Статистика сервиси убактылуу жеткиликсиз. Кийинчерээк аракет кылыңыз.",
                gatewayTimeout: "Статистика сервиси өз убагында жооп берген жок. Кайра аракет кылыңыз.",
                invalidJson: "Сервистен туура эмес жооп келди. Кайра аракет кылыңыз.",
                configuration: "Сервистин дареги жөндөлгөн эмес. Администраторго кайрылыңыз.",
                unknown: "Жооп алуу мүмкүн болгон жок. Кайра аракет кылыңыз.",
            },
            topics: [
                ["Калк", "Кыргызстандын калкынын негизги көрсөткүчтөрү жөнүндө айтып бериңиз."],
                ["Экономика", "Кыргызстандын экономикасынын кандай негизги көрсөткүчтөрү бар?"],
                ["Баалар", "Кыргызстанда керектөө баалары кандай өзгөрдү?"],
                ["Эмгек рыногу", "Кыргызстандагы жумуш менен камсыз кылуу жана жумушсуздук жөнүндө айтып бериңиз."],
                ["Билим берүү", "Кыргызстандагы билим берүү боюнча кандай маалыматтар бар?"],
            ],
            suggestions: [
                "Кыргызстандын калкынын саны кандай өзгөрдү?",
                "Акыркы жылдардагы инфляциянын динамикасы кандай?",
                "Жумуш менен камсыз болуу жана жумушсуздук деңгээли кандай?",
                "Орточо эмгек акы кандай өзгөрдү?",
            ],
        },
    };

    const elements = {
        body: document.body,
        sidebar: document.getElementById("sidebar"),
        sidebarBackdrop: document.getElementById("sidebarBackdrop"),
        openSidebarButton: document.getElementById("openSidebarButton"),
        closeSidebarButton: document.getElementById("closeSidebarButton"),
        newChatButton: document.getElementById("newChatButton"),
        clearChatButton: document.getElementById("clearChatButton"),
        topicList: document.getElementById("topicList"),
        chatRegion: document.getElementById("chatRegion"),
        messageList: document.getElementById("messageList"),
        requestStatus: document.getElementById("requestStatus"),
        chatForm: document.getElementById("chatForm"),
        messageInput: document.getElementById("messageInput"),
        characterCounter: document.getElementById("characterCounter"),
        sendButton: document.getElementById("sendButton"),
        languageSwitch: document.querySelector(".language-switch"),
        languageButtons: [...document.querySelectorAll("[data-language]")],
    };

    const missingElementNames = Object.entries(elements)
        .filter(([, element]) => element === null)
        .map(([name]) => name);

    if (missingElementNames.length > 0 || elements.languageButtons.length === 0) {
        const fallback = document.createElement("p");
        fallback.setAttribute("role", "alert");
        fallback.textContent =
            "Интерфейс не удалось загрузить. Обновите страницу или обратитесь к администратору.";
        document.body.replaceChildren(fallback);
        return;
    }

    const appConfig = window.APP_CONFIG || {};
    const apiBaseUrl = normalizeApiBaseUrl(appConfig.API_BASE_URL);
    const chatEndpoint = `${apiBaseUrl}/chat`;
    const configuredTimeout = Number(appConfig.REQUEST_TIMEOUT_MS);
    const requestTimeoutMs = Number.isFinite(configuredTimeout)
        ? Math.max(1000, configuredTimeout)
        : 65000;

    const state = {
        language: loadLanguage(),
        sessionId: loadSessionId(),
        messages: loadMessages(),
        isSending: false,
        sidebarOpen: false,
        activeController: null,
        requestSequence: 0,
    };

    const mobileMedia = window.matchMedia("(max-width: 960px)");
    let announcementTimer = 0;

    class ChatRequestError extends Error {
        constructor(code, language = "") {
            super(code);
            this.name = "ChatRequestError";
            this.code = code;
            this.language = language;
        }
    }

    function currentTranslations() {
        return translations[state.language];
    }

    function safeStorageGet(key) {
        try {
            return window.localStorage.getItem(key);
        } catch {
            return null;
        }
    }

    function safeStorageSet(key, value) {
        try {
            window.localStorage.setItem(key, value);
        } catch {
            // Storage is optional; the in-memory chat continues to work.
        }
    }

    function safeStorageRemove(key) {
        try {
            window.localStorage.removeItem(key);
        } catch {
            // Storage is optional; the in-memory chat continues to work.
        }
    }

    function loadLanguage() {
        const storedLanguage = safeStorageGet(LANGUAGE_STORAGE_KEY);
        return ALLOWED_LANGUAGES.has(storedLanguage) ? storedLanguage : "ru";
    }

    function newId() {
        return crypto.randomUUID();
    }

    function loadSessionId() {
        const stored = safeStorageGet(SESSION_STORAGE_KEY);
        if (stored && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(stored)) {
            return stored;
        }
        safeStorageRemove(MESSAGE_STORAGE_KEY);
        const id = newId();
        safeStorageSet(SESSION_STORAGE_KEY, id);
        return id;
    }

    function containsPotentialSecret(value) {
        if (typeof value !== "string") {
            return false;
        }

        return [
            /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/i,
            /\bapi[_ -]?key\s*[:=]/i,
            /\b(?:access|auth|refresh)[_ -]?token\s*[:=]/i,
            /\bpassword\s*[:=]/i,
            /\bcredential\s*[:=]/i,
            /\bencryption[_ -]?key\s*[:=]/i,
            /\bbearer\s+[a-z0-9._~-]+/i,
        ].some((pattern) => pattern.test(value));
    }

    function sourceContainsSensitiveQuery(sourceUrl) {
        if (!sourceUrl) {
            return false;
        }

        try {
            const url = new URL(sourceUrl);
            return [...url.searchParams.keys()].some((key) =>
                /(?:token|key|secret|password|credential)/i.test(key),
            );
        } catch {
            return true;
        }
    }

    function normalizeSourceUrl(rawValue) {
        if (typeof rawValue !== "string" || !rawValue.trim()) {
            return "";
        }

        try {
            const url = new URL(rawValue.trim());
            return ["http:", "https:"].includes(url.protocol) ? url.href : "";
        } catch {
            return "";
        }
    }

    function normalizeApiBaseUrl(rawValue) {
        if (typeof rawValue !== "string" || !rawValue.trim()) {
            return "";
        }

        try {
            const url = new URL(rawValue.trim());
            if (!["http:", "https:"].includes(url.protocol)) {
                return "";
            }
            return url.href.replace(/\/+$/, "");
        } catch {
            return "";
        }
    }

    function normalizeStoredMessage(value) {
        if (!value || typeof value !== "object") {
            return null;
        }

        if (!["user", "bot"].includes(value.role) || typeof value.text !== "string") {
            return null;
        }

        const parsedTimestamp = Date.parse(value.timestamp);
        const normalizedSource = normalizeSourceUrl(value.sourceUrl);
        const sourceUrl = sourceContainsSensitiveQuery(normalizedSource)
            ? ""
            : normalizedSource;
        const errorCode = ERROR_CODES.has(value.errorCode) ? value.errorCode : "";

        if (!value.text.trim() && !errorCode) {
            return null;
        }

        return {
            id: typeof value.id === "string" ? value.id : createId(),
            role: value.role,
            language: ALLOWED_LANGUAGES.has(value.language) ? value.language : "",
            charts: value.role === "bot" ? (window.StatCharts?.normalizeList(value.charts) || []) : [],
            text: value.text.slice(0, 20000),
            timestamp: Number.isNaN(parsedTimestamp)
                ? new Date().toISOString()
                : new Date(parsedTimestamp).toISOString(),
            sourceUrl: value.role === "bot" ? sourceUrl : "",
            errorCode: value.role === "bot" ? errorCode : "",
            retryText:
                value.role === "bot" && typeof value.retryText === "string"
                    ? value.retryText.slice(0, MAX_MESSAGE_LENGTH)
                    : "",
        };
    }

    function loadMessages() {
        const rawMessages = safeStorageGet(MESSAGE_STORAGE_KEY);

        if (!rawMessages) {
            return [];
        }

        try {
            const parsed = JSON.parse(rawMessages);
            if (!Array.isArray(parsed)) {
                return [];
            }

            return parsed
                .map(normalizeStoredMessage)
                .filter(Boolean)
                .slice(-MAX_STORED_MESSAGES);
        } catch {
            return [];
        }
    }

    function persistMessages() {
        const safeMessages = state.messages
            .filter(
                (message) =>
                    !containsPotentialSecret(message.text) &&
                    !containsPotentialSecret(message.retryText),
            )
            .map((message) => ({
                ...message,
                sourceUrl: sourceContainsSensitiveQuery(message.sourceUrl)
                    ? ""
                    : message.sourceUrl,
            }))
            .slice(-MAX_STORED_MESSAGES);

        safeStorageSet(MESSAGE_STORAGE_KEY, JSON.stringify(safeMessages));
    }

    function createId() {
        if (window.crypto && typeof window.crypto.randomUUID === "function") {
            return window.crypto.randomUUID();
        }

        return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    }

    function createElement(tagName, className = "", text = "") {
        const element = document.createElement(tagName);
        if (className) {
            element.className = className;
        }
        if (text) {
            element.textContent = text;
        }
        return element;
    }

    function createSvg(paths) {
        const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        svg.setAttribute("viewBox", "0 0 24 24");
        svg.setAttribute("aria-hidden", "true");

        paths.forEach((pathData) => {
            const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
            path.setAttribute("d", pathData);
            svg.appendChild(path);
        });

        return svg;
    }

    function formatTimestamp(timestamp) {
        const locale = state.language === "kg" ? "ky-KG" : "ru-RU";
        return new Intl.DateTimeFormat(locale, {
            hour: "2-digit",
            minute: "2-digit",
        }).format(new Date(timestamp));
    }

    function announce(message) {
        window.clearTimeout(announcementTimer);
        elements.requestStatus.textContent = message;
        announcementTimer = window.setTimeout(() => {
            if (!state.isSending) {
                elements.requestStatus.textContent = "";
            }
        }, 2200);
    }

    function applyTranslations() {
        const text = currentTranslations();
        document.documentElement.lang = state.language === "kg" ? "ky" : "ru";
        document.title = text.pageTitle;

        document.querySelectorAll("[data-i18n]").forEach((element) => {
            const key = element.dataset.i18n;
            if (text[key]) {
                element.textContent = text[key];
            }
        });

        document.querySelectorAll("[data-i18n-placeholder]").forEach((element) => {
            const key = element.dataset.i18nPlaceholder;
            if (text[key]) {
                element.setAttribute("placeholder", text[key]);
            }
        });

        elements.openSidebarButton.setAttribute("aria-label", text.openMenu);
        elements.closeSidebarButton.setAttribute("aria-label", text.closeMenu);
        elements.sidebarBackdrop.setAttribute("aria-label", text.closeMenu);
        elements.clearChatButton.setAttribute("aria-label", text.clearChat);
        elements.sendButton.setAttribute("aria-label", text.sendMessage);
        elements.languageSwitch.setAttribute("aria-label", text.languageLabel);
        elements.chatRegion.setAttribute("aria-label", text.chatLabel);

        elements.languageButtons.forEach((button) => {
            button.setAttribute(
                "aria-pressed",
                String(button.dataset.language === state.language),
            );
        });
    }

    function renderTopics() {
        const fragment = document.createDocumentFragment();

        currentTranslations().topics.forEach(([label, question]) => {
            const button = createElement("button", "topic-button", label);
            button.type = "button";
            button.disabled = state.isSending;
            button.addEventListener("click", () => {
                closeSidebar();
                setComposerMessage(question);
            });
            fragment.appendChild(button);
        });

        elements.topicList.replaceChildren(fragment);
    }

    function createWelcomeState() {
        const text = currentTranslations();
        const welcome = createElement("div", "welcome-state");
        const mark = createElement("div", "welcome-mark");
        mark.setAttribute("aria-hidden", "true");
        mark.appendChild(
            createSvg([
                "M4 19V9M10 19V5M16 19v-7M22 19H2",
                "m4 6 6-4 6 4 6-4",
            ]),
        );

        const title = createElement("h2", "", text.welcomeTitle);
        const description = createElement("p", "", text.welcomeText);
        const suggestions = createElement("div", "suggestion-grid");

        text.suggestions.forEach((question) => {
            const button = createElement("button", "suggestion-button", question);
            button.type = "button";
            button.disabled = state.isSending;
            button.addEventListener("click", () => setComposerMessage(question));
            suggestions.appendChild(button);
        });

        welcome.append(mark, title, description, suggestions);
        return welcome;
    }

    function createSourceCard(sourceUrl, language) {
        const card = createElement("div", "source-card");
        const label = createElement("strong", "", (translations[language] || currentTranslations()).source);
        const link = createElement("a", "", sourceUrl);
        link.href = sourceUrl;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        card.append(label, link);
        return card;
    }

    function createCopyButton(text) {
        const button = createElement("button", "message-action");
        button.type = "button";
        button.setAttribute("aria-label", currentTranslations().copy);
        button.appendChild(
            createSvg([
                "M8 8h11v11H8z",
                "M16 8V5H5v11h3",
            ]),
        );
        button.addEventListener("click", async () => {
            try {
                await navigator.clipboard.writeText(text);
                button.setAttribute("aria-label", currentTranslations().copied);
                announce(currentTranslations().copied);
            } catch {
                announce(currentTranslations().copyFailed);
            }
        });
        return button;
    }

    function createRetryButton(retryText, errorMessageId) {
        const button = createElement("button", "message-action retry-button");
        button.type = "button";
        button.appendChild(createSvg(["M4 12a8 8 0 1 0 2.34-5.66L4 8", "M4 4v4h4"]));
        button.appendChild(createElement("span", "", currentTranslations().retry));
        button.addEventListener("click", () =>
            sendMessage(retryText, {
                recordUserMessage: false,
                removeMessageId: errorMessageId,
            }),
        );
        return button;
    }

    function createMessageNode(message) {
        const isUser = message.role === "user";
        const wrapper = createElement(
            "article",
            [
                "message",
                isUser ? "message--user" : "message--bot",
                message.errorCode ? "message--error" : "",
            ]
                .filter(Boolean)
                .join(" "),
        );

        if (!isUser) {
            wrapper.appendChild(createElement("div", "message-avatar", "AI"));
        }

        const body = createElement("div", "message-body");
        const displayText = message.errorCode
            ? (translations[message.language] || currentTranslations()).errors[message.errorCode]
            : message.text;
        const bubble = createElement("div", "message-bubble", displayText);
        if (ALLOWED_LANGUAGES.has(message.language)) {
            bubble.lang = message.language === "kg" ? "ky" : "ru";
        }

        if (message.sourceUrl) {
            bubble.appendChild(createSourceCard(message.sourceUrl, message.language));
        }

        const meta = createElement("div", "message-meta");
        const time = createElement("time", "", formatTimestamp(message.timestamp));
        time.dateTime = message.timestamp;
        meta.appendChild(time);

        if (!isUser && !message.errorCode) {
            meta.appendChild(createCopyButton(message.text));
        }

        if (message.errorCode && message.retryText) {
            meta.appendChild(createRetryButton(message.retryText, message.id));
        }

        body.append(bubble, meta);
        if (!isUser && !message.errorCode && window.StatCharts) {
            const charts = window.StatCharts.normalizeList(message.charts);
            if (charts.length) {
                body.classList.add("message-body--charts");
                const visualizations = createElement("div", "message-charts");
                for (const chart of charts) visualizations.appendChild(window.StatCharts.create(chart, message.language || state.language));
                body.insertBefore(visualizations, meta);
            }
        }
        wrapper.appendChild(body);
        return wrapper;
    }

    function createTypingMessage() {
        const wrapper = createElement("article", "message message--bot");
        wrapper.appendChild(createElement("div", "message-avatar", "AI"));

        const body = createElement("div", "message-body");
        const bubble = createElement("div", "message-bubble typing-bubble");
        const indicator = createElement("div", "typing-indicator");
        indicator.setAttribute("role", "status");
        indicator.setAttribute("aria-label", currentTranslations().typing);

        for (let index = 0; index < 3; index += 1) {
            indicator.appendChild(document.createElement("span"));
        }

        bubble.appendChild(indicator);
        body.appendChild(bubble);
        wrapper.appendChild(body);
        return wrapper;
    }

    function renderMessages() {
        const fragment = document.createDocumentFragment();

        if (state.messages.length === 0) {
            fragment.appendChild(createWelcomeState());
        } else {
            state.messages.forEach((message) => {
                fragment.appendChild(createMessageNode(message));
            });

            if (state.isSending) {
                fragment.appendChild(createTypingMessage());
            }
        }

        elements.messageList.replaceChildren(fragment);
        elements.chatRegion.setAttribute("aria-busy", String(state.isSending));
        window.requestAnimationFrame(scrollToBottom);
    }

    function renderInterface() {
        applyTranslations();
        renderTopics();
        renderMessages();
        updateComposer();
    }

    function updateComposer() {
        const length = elements.messageInput.value.length;
        const hasMessage = elements.messageInput.value.trim().length > 0;
        elements.characterCounter.textContent = `${length} / ${MAX_MESSAGE_LENGTH}`;
        elements.characterCounter.classList.toggle("is-near-limit", length >= 1800);
        elements.sendButton.disabled = state.isSending || !hasMessage;
        elements.messageInput.disabled = state.isSending;

        elements.topicList.querySelectorAll("button").forEach((button) => {
            button.disabled = state.isSending;
        });

        elements.requestStatus.textContent = state.isSending
            ? currentTranslations().typing
            : "";
    }

    function resizeTextarea() {
        elements.messageInput.style.height = "auto";
        elements.messageInput.style.height = `${Math.min(
            elements.messageInput.scrollHeight,
            160,
        )}px`;
    }

    function setComposerMessage(message) {
        if (state.isSending) {
            return;
        }

        elements.messageInput.value = String(message).slice(0, MAX_MESSAGE_LENGTH);
        resizeTextarea();
        updateComposer();
        elements.messageInput.focus();
    }

    function scrollToBottom() {
        elements.chatRegion.scrollTop = elements.chatRegion.scrollHeight;
    }

    function addStoredMessage(message) {
        state.messages.push({
            id: createId(),
            timestamp: new Date().toISOString(),
            sourceUrl: "",
            errorCode: "",
            retryText: "",
            ...message,
        });
        state.messages = state.messages.slice(-MAX_STORED_MESSAGES);
        persistMessages();
    }

    function extractSourceFromText(rawText) {
        const sourcePattern = /(?:Источник|Булак|Source)\s*:\s*(https?:\/\/[^\s<>"']+)/i;
        const match = rawText.match(sourcePattern);

        if (!match) {
            return { text: rawText.trim(), sourceUrl: "" };
        }

        return {
            text: rawText.replace(match[0], "").trim(),
            sourceUrl: normalizeSourceUrl(match[1]),
        };
    }

    function stringifyValue(value) {
        if (typeof value === "string") {
            return value;
        }

        if (value === null || value === undefined) {
            return "";
        }

        if (typeof value === "object") {
            return JSON.stringify(value, null, 2);
        }

        return String(value);
    }

    function findSeparateSource(data) {
        if (!data || typeof data !== "object" || Array.isArray(data)) {
            return "";
        }

        const candidate = data.sourceUrl || data.source_url || data.source;
        if (typeof candidate === "string") {
            return normalizeSourceUrl(candidate);
        }

        if (candidate && typeof candidate === "object") {
            return normalizeSourceUrl(candidate.url || candidate.href || "");
        }

        return "";
    }

    function normalizeResponse(data) {
        let rawText = "";

        if (data && typeof data === "object" && !Array.isArray(data)) {
            const responseKeys = ["text", "answer", "message", "response"];
            const responseKey = responseKeys.find(
                (key) => Object.hasOwn(data, key) && data[key] !== null,
            );
            rawText = responseKey ? stringifyValue(data[responseKey]) : stringifyValue(data);
        } else {
            rawText = stringifyValue(data);
        }

        const extracted = extractSourceFromText(rawText);
        return {
            text: extracted.text || currentTranslations().emptyResponse,
            sourceUrl: findSeparateSource(data) || extracted.sourceUrl,
            language: ALLOWED_LANGUAGES.has(data?.language) ? data.language : state.language,
            charts: window.StatCharts?.normalizeList(data?.charts) || [],
        };
    }

    function errorCodeForStatus(statusCode) {
        const statusMap = {
            409: "busy",
            429: "rateLimit",
            422: "validation",
            500: "server",
            502: "badGateway",
            504: "gatewayTimeout",
            503: "badGateway",
        };
        return statusMap[statusCode] || "unknown";
    }

    async function requestAnswer(message) {
        if (!apiBaseUrl) {
            throw new ChatRequestError("configuration");
        }

        const controller = new AbortController();
        state.activeController = controller;
        let didTimeout = false;
        const timeoutId = window.setTimeout(() => {
            didTimeout = true;
            controller.abort();
        }, requestTimeoutMs);

        try {
            const response = await fetch(chatEndpoint, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({ message, language: state.language, session_id: state.sessionId, request_id: newId() }),
                signal: controller.signal,
            });

            if (!response.ok) {
                let detail;
                try { detail = (await response.json()).detail; } catch {}
                const code = ERROR_CODES.has(detail?.code) ? detail.code : errorCodeForStatus(response.status);
                throw new ChatRequestError(code, ALLOWED_LANGUAGES.has(detail?.language) ? detail.language : state.language);
            }

            try {
                return normalizeResponse(await response.json());
            } catch (error) {
                if (error instanceof ChatRequestError) {
                    throw error;
                }
                throw new ChatRequestError("invalidJson");
            }
        } catch (error) {
            if (error instanceof ChatRequestError) {
                throw error;
            }

            if (error && error.name === "AbortError") {
                throw new ChatRequestError(didTimeout ? "timeout" : "unknown");
            }

            if (error instanceof TypeError) {
                throw new ChatRequestError("unavailable");
            }

            throw new ChatRequestError("unknown");
        } finally {
            window.clearTimeout(timeoutId);
            if (state.activeController === controller) {
                state.activeController = null;
            }
        }
    }

    async function sendMessage(
        rawMessage,
        { recordUserMessage = true, removeMessageId = "" } = {},
    ) {
        const message = String(rawMessage || "").trim();

        if (!message || message.length > MAX_MESSAGE_LENGTH || state.isSending) {
            return;
        }

        if (removeMessageId) {
            state.messages = state.messages.filter(
                (storedMessage) => storedMessage.id !== removeMessageId,
            );
            persistMessages();
        }

        if (recordUserMessage) {
            addStoredMessage({ role: "user", text: message });
        }

        const requestId = ++state.requestSequence;
        elements.messageInput.value = "";
        resizeTextarea();
        state.isSending = true;
        renderMessages();
        renderTopics();
        updateComposer();

        let botMessage;

        try {
            const answer = await requestAnswer(message);
            botMessage = {
                role: "bot",
                text: answer.text,
                sourceUrl: answer.sourceUrl,
                language: answer.language,
                charts: answer.charts,
            };
        } catch (error) {
            const errorCode =
                error instanceof ChatRequestError && ERROR_CODES.has(error.code)
                    ? error.code
                    : "unknown";
            botMessage = {
                role: "bot",
                text: "",
                errorCode,
                retryText: message,
                language: error.language || state.language,
            };
        } finally {
            if (requestId !== state.requestSequence) {
                return;
            }

            state.isSending = false;
            addStoredMessage(botMessage);
            renderInterface();
            elements.messageInput.focus();
        }
    }

    function clearConversation() {
        if (!state.isSending && state.messages.length === 0) {
            return;
        }

        if (!window.confirm(currentTranslations().clearConfirm)) {
            return;
        }

        state.requestSequence += 1;
        if (state.activeController) {
            state.activeController.abort();
            state.activeController = null;
        }
        state.isSending = false;
        const oldSessionId = state.sessionId;
        state.sessionId = newId();
        safeStorageSet(SESSION_STORAGE_KEY, state.sessionId);
        if (apiBaseUrl) {
            fetch(`${apiBaseUrl}/sessions/${oldSessionId}`, { method: "DELETE" }).catch(() => {});
        }
        state.messages = [];
        safeStorageRemove(MESSAGE_STORAGE_KEY);
        elements.messageInput.value = "";
        resizeTextarea();
        closeSidebar();
        renderInterface();
        elements.messageInput.focus();
    }

    function setLanguage(language) {
        if (!ALLOWED_LANGUAGES.has(language) || language === state.language) {
            return;
        }

        state.language = language;
        safeStorageSet(LANGUAGE_STORAGE_KEY, language);
        renderInterface();
    }

    function updateSidebarState() {
        const isMobile = mobileMedia.matches;
        const isVisible = !isMobile || state.sidebarOpen;
        elements.sidebar.setAttribute("aria-hidden", String(!isVisible));
        elements.openSidebarButton.setAttribute(
            "aria-expanded",
            String(isMobile && state.sidebarOpen),
        );
        elements.body.classList.toggle("sidebar-open", isMobile && state.sidebarOpen);
    }

    function openSidebar() {
        if (!mobileMedia.matches) {
            return;
        }
        state.sidebarOpen = true;
        updateSidebarState();
        elements.closeSidebarButton.focus();
    }

    function closeSidebar({ restoreFocus = false } = {}) {
        if (!mobileMedia.matches) {
            return;
        }
        state.sidebarOpen = false;
        updateSidebarState();
        if (restoreFocus) {
            elements.openSidebarButton.focus();
        }
    }

    elements.chatForm.addEventListener("submit", (event) => {
        event.preventDefault();
        sendMessage(elements.messageInput.value);
    });

    elements.messageInput.addEventListener("input", () => {
        resizeTextarea();
        updateComposer();
    });

    elements.messageInput.addEventListener("keydown", (event) => {
        if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
            event.preventDefault();
            elements.chatForm.requestSubmit();
        }
    });

    elements.languageButtons.forEach((button) => {
        button.addEventListener("click", () => setLanguage(button.dataset.language));
    });

    elements.newChatButton.addEventListener("click", clearConversation);
    elements.clearChatButton.addEventListener("click", clearConversation);
    elements.openSidebarButton.addEventListener("click", openSidebar);
    elements.closeSidebarButton.addEventListener("click", () =>
        closeSidebar({ restoreFocus: true }),
    );
    elements.sidebarBackdrop.addEventListener("click", () =>
        closeSidebar({ restoreFocus: true }),
    );

    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && state.sidebarOpen) {
            closeSidebar({ restoreFocus: true });
            return;
        }

        if (event.key === "Tab" && state.sidebarOpen && mobileMedia.matches) {
            const focusable = [
                ...elements.sidebar.querySelectorAll("button:not([disabled])"),
            ];
            const first = focusable[0];
            const last = focusable[focusable.length - 1];

            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        }
    });

    mobileMedia.addEventListener("change", () => {
        state.sidebarOpen = false;
        updateSidebarState();
    });

    let previousViewportWidth = window.innerWidth;
    window.addEventListener("resize", () => {
        const widthChanged = Math.abs(window.innerWidth - previousViewportWidth) > 40;
        previousViewportWidth = window.innerWidth;

        if (widthChanged && state.sidebarOpen) {
            state.sidebarOpen = false;
            updateSidebarState();
        }

        resizeTextarea();
    });

    updateSidebarState();
    renderInterface();
    resizeTextarea();
    elements.messageInput.focus();
})();
