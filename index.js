import { extension_settings, getContext, saveSettingsDebounced } from "../../../extensions.js";

const EXT = "phonecall";
const DEFAULTS = {
    language: "en",
    subtitleLanguage: "ko",
    apiProfile: "",
    elevenLabsVoiceId: "",
    contactsByChat: {},
};
let settings;
let overlay;

function chatKey(ctx) {
    // Chat-specific storage: switching chats selects a different phonebook.
    const chatId = ctx?.chatId;
    if (chatId !== undefined && chatId !== null && String(chatId).length) {
        return `chat:${String(chatId)}`;
    }
    const character = ctx?.name || ctx?.characterName || "unknown";
    return `character:${String(character)}`;
}

function contactsFor(ctx = getContext()) {
    const key = chatKey(ctx);
    settings.contactsByChat[key] ??= [];
    return settings.contactsByChat[key];
}

function persist() {
    extension_settings[EXT] = settings;
    saveSettingsDebounced();
}

function safe(value = "") {
    return String(value).replace(/[&<>"']/g, c => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    })[c]);
}

function activeCharacter(ctx) {
    const id = ctx?.characterId;
    const data = Number.isInteger(id) ? ctx?.characters?.[id] : null;
    const avatarName = data?.avatar;
    return {
        name: ctx?.name || data?.name || ctx?.characterName || "현재 캐릭터",
        avatar: avatarName && avatarName !== "none"
            ? `/characters/${encodeURIComponent(avatarName)}`
            : "",
    };
}

function closeOverlay() {
    overlay?.remove();
    overlay = null;
}

function showPhonebook() {
    const ctx = getContext();
    const current = activeCharacter(ctx);
    const contacts = contactsFor(ctx);

    closeOverlay();
    overlay = document.createElement("div");
    overlay.className = "phonecall-overlay";
    overlay.innerHTML = `
      <section class="phonecall-panel">
        <header class="phonecall-header">
          <div><strong>전화번호부</strong><small>${safe(current.name)} 채팅 전용</small></div>
          <button class="menu_button" data-action="close" aria-label="닫기">✕</button>
        </header>
        <div class="phonecall-list" id="phonecall-list"></div>
        <button class="menu_button phonecall-add" data-action="add">＋ 연락처 추가</button>
      </section>`;
    document.body.append(overlay);

    const list = overlay.querySelector("#phonecall-list");
    const entries = [{ id: "__active_character__", ...current, isCurrent: true }, ...contacts];
    for (const person of entries) {
        const row = document.createElement("article");
        row.className = "phonecall-contact";
        const avatar = person.avatar
            ? `<img class="phonecall-avatar" src="${safe(person.avatar)}" alt="">`
            : `<div class="phonecall-avatar phonecall-placeholder">♡</div>`;
        row.innerHTML = `${avatar}
          <div class="phonecall-person">
            <strong>${safe(person.name)}</strong>
            <small>${person.isCurrent ? "현재 채팅 캐릭터" : "연락처"}</small>
          </div>
          <button class="phonecall-call" data-call="${safe(person.id)}" title="전화 걸기">☎</button>`;
        list.append(row);
    }

    overlay.addEventListener("click", event => {
        const action = event.target.closest("[data-action]")?.dataset.action;
        if (action === "close") closeOverlay();
        if (action === "add") addContact();
        const callId = event.target.closest("[data-call]")?.dataset.call;
        if (callId) showCallPreview(entries.find(x => x.id === callId));
    });
}

function addContact() {
    const name = prompt("연락처 이름");
    if (!name?.trim()) return;
    const avatar = prompt("프로필 사진 URL (선택사항)") || "";
    const voiceId = prompt("ElevenLabs Voice ID (선택사항)") || "";
    contactsFor().push({
        id: globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`,
        name: name.trim(),
        avatar: avatar.trim(),
        voiceId: voiceId.trim(),
    });
    persist();
    showPhonebook();
}

function showCallPreview(person) {
    if (!person) return;
    closeOverlay();
    overlay = document.createElement("div");
    overlay.className = "phonecall-overlay";
    overlay.innerHTML = `
      <section class="phonecall-panel phonecall-call-screen">
        <header class="phonecall-header">
          <button class="menu_button" data-action="back">←</button>
          <strong>LIVE CALL</strong>
          <button class="menu_button" data-action="close">✕</button>
        </header>
        <div class="phonecall-caller">
          ${person.avatar ? `<img class="phonecall-large-avatar" src="${safe(person.avatar)}" alt="">` : `<div class="phonecall-large-avatar phonecall-placeholder">♡</div>`}
          <h2>${safe(person.name)}</h2>
          <p>통화 연결 기능 준비 중</p>
        </div>
        <div class="phonecall-log">
          <p>전화번호부와 통화 화면 UI가 설치됐어.</p>
          <p class="phonecall-note">실시간 음성 통화는 다음 단계에서 ElevenLabs 연결 및 보안 서버 토큰 처리를 추가해야 해.</p>
        </div>
        <button class="phonecall-hangup" data-action="end">통화 종료</button>
      </section>`;
    document.body.append(overlay);
    overlay.addEventListener("click", event => {
        const action = event.target.closest("[data-action]")?.dataset.action;
        if (action === "back") showPhonebook();
        if (action === "close" || action === "end") closeOverlay();
    });
}

function bindSettings() {
    const language = document.getElementById("phonecall-language");
    const subtitle = document.getElementById("phonecall-subtitle-language");
    const voice = document.getElementById("phonecall-voice-id");
    if (!language || language.dataset.bound) return;
    language.dataset.bound = "1";
    language.value = settings.language;
    subtitle.value = settings.subtitleLanguage;
    voice.value = settings.elevenLabsVoiceId;
    language.addEventListener("change", () => { settings.language = language.value; persist(); });
    subtitle.addEventListener("change", () => { settings.subtitleLanguage = subtitle.value; persist(); });
    voice.addEventListener("change", () => { settings.elevenLabsVoiceId = voice.value.trim(); persist(); });
}

jQuery(async () => {
    settings = Object.assign(structuredClone(DEFAULTS), extension_settings[EXT] || {});
    extension_settings[EXT] = settings;

    const html = `
      <div id="phonecall-settings" class="phonecall-settings">
        <div class="inline-drawer">
          <div class="inline-drawer-toggle inline-drawer-header">
            <b>Live Phone Call</b><div class="inline-drawer-icon fa-solid fa-circle-chevron-down"></div>
          </div>
          <div class="inline-drawer-content">
            <label>캐릭터 발화 언어
              <select id="phonecall-language" class="text_pole">
                <option value="en">English</option><option value="ja">日本語</option><option value="ko">한국어</option>
              </select>
            </label>
            <label>번역 자막 언어
              <select id="phonecall-subtitle-language" class="text_pole">
                <option value="ko">한국어</option><option value="en">English</option><option value="ja">日本語</option>
              </select>
            </label>
            <label>기본 ElevenLabs Voice ID
              <input id="phonecall-voice-id" class="text_pole" type="text" placeholder="Voice ID">
            </label>
            <p class="phonecall-note">API 프로필 선택 및 실시간 통화 연결은 후속 구현 대상이야. API 키를 브라우저에 직접 저장하지 않도록 보안 서버 연결을 먼저 구성해야 해.</p>
          </div>
        </div>
      </div>`;
    $("#extensions_settings").append(html);
    bindSettings();

    const button = document.createElement("button");
    button.className = "menu_button phonecall-launch";
    button.innerHTML = '<i class="fa-solid fa-phone"></i> 전화번호부';
    button.addEventListener("click", showPhonebook);
    const root = document.createElement("div");
    root.id = "phonecall-launcher";
    root.append(button);
    $("#extensions_settings").append(root);
});
