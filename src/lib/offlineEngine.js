// Built-in offline Hinglish/English AI Assistant reply engine.
// Used automatically when no external Gemini / Groq / OpenAI proxy key is configured.

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function generateOfflineReply({ userMessage = '', settings = {} }) {
  const nick = (settings.userNickname || '').trim();
  const greetName = nick ? ` ${nick}` : '';
  const raw = String(userMessage || '').replace(/<\/?user_message>/g, '').trim();
  const msg = raw.toLowerCase();

  if (/hi|hello|hey|namaste|salam|yo\b/.test(msg)) {
    return pick([
      `Hello${greetName}! **ROYAL AI Omni-Studio** ready hai. Aaj coding, writing, image prompt, ya brainstorming — kis cheez mein help karun?`,
      `Hey${greetName}! Batao, aaj kya build ya create karna hai? Main online API ya offline mode dono ke saath ready hoon.`,
    ]);
  }

  if (/prompt|image|art|studio|render|poster/.test(msg)) {
    return `Here is a crisp studio prompt idea:\n\n> *"Ultra-detailed cinematic wide shot, volumetric golden rim lighting, deep obsidian atmospheric background, sharp 8k composition, subtle floating bokeh particles"*\n\nIse seedha **Donghua 3D Studio** tab mein paste karke color grade, caption, aur storyboard frame save kar sakte ho!`;
  }

  if (/code|bug|react|js|python|api|firebase|database/.test(msg)) {
    return `Bilkul${greetName}! Offline fallback mode mein hoon, par agar real code debugging chahiye toh **Settings → Developer Settings** mein apna Gemini/OpenAI proxy endpoint connect karo. Tab tak:\n- Apna exact error stacktrace paste karo\n- Batayo expected vs actual behavior kya hai\n- Firebase Cloud Sync already connected hai **Cloud & Colab Hub** mein!`;
  }

  if (/secret|hidden|dev|developer|setting|theme|lock/.test(msg)) {
    return `Sidebar mein **Settings** kholo:\n- **General**: language, voice, stealth blur\n- **Secret Settings**: passcode-protected vault & theme preferences\n- **Developer Settings**: live event console, API overrides, backup/restore & wipe all`;
  }

  if (/cloud|login|google|sync|backup|save/.test(msg)) {
    return `Top-right **Sign in** button ya **Cloud & Colab Hub** se Google Login karke apna chats, gallery, storyboard aur settings **Firestore (royal-ai-hub-db)** par cloud sync kar sakte ho!`;
  }

  return pick([
    `Sunn liya: *"${raw.slice(0, 140)}${raw.length > 140 ? '…' : ''}"*\n\nAbhi app **Offline Smart Mode** par chal raha hai. Full live LLM replies ke liye **Settings → Developer Settings** mein API endpoint set karo, ya **Donghua 3D Studio** / **Quantum Star Map** / **Cloud Hub** explore karo.`,
    `Good point${greetName}! Is topic ko aur explore karne ke liye **Settings → Developer Settings** mein live AI engine link kar sakte ho. Kya main iske liye ek clean outline ya image prompt bana doon?`,
  ]);
}
