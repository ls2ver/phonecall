# SillyTavern Live Phone Call

Standalone SillyTavern extension scaffold. It does not use Discord and does not modify messenger/photo extensions.

## Install

```sh
cd ~/SillyTavern/data/default-user/extensions
git clone https://github.com/ls2ver/phonecall.git
```

Restart SillyTavern, then open Extensions and use **전화번호부**.

## Current implementation status

This first stage provides:
- Extension manifest and settings UI.
- Per-chat phonebook storage.
- Current chat character entry plus manually added contacts.
- Contact name, avatar URL and optional ElevenLabs Voice ID.
- Call-screen UI placeholder.
- Character output language and subtitle target language preferences.

**Not implemented yet:** real-time microphone streaming, ElevenLabs Scribe/TTS session, API-profile switching, character response orchestration, and live translation subtitles. The call button currently opens a preview screen; it does not place a real call.

## Security

Do not put ElevenLabs API keys in client-side extension files. Real-time speech integration needs a secure server-side token/proxy endpoint and explicit microphone permission (HTTPS or localhost).
