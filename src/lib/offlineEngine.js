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
    return `Abhi main **OFFLINE ASSISTANT** fallback mode mein hoon. Real coding & debugging responses ke liye **Settings → AI Providers (ROYAL AI Provider Center)** mein apna Node.js backend URL set karo. Tab tak apna exact error stacktrace ya goal likho, main structured checklist bana deta hoon.`;
  }

  if (/secret|hidden|dev|developer|setting|theme|lock|provider/.test(msg)) {
    return `Sidebar mein **Settings** kholo:\n- **AI Providers**: ROYAL AI Provider Center (provider, model, backend URL, temperature, test connection)\n- **All (100)**: 100 live persistent controls\n- **Secret Vault**: passcode lock & export kill-switch\n- **Dev Console**: live logs, storage stats & wipe`;
  }

  if (/cloud|login|google|sync|backup|save/.test(msg)) {
    return `Top-right **Sign in** button ya **Cloud & Colab Hub** se Google Login karke apna workspace **Firestore (royal-ai-hub-db)** par sync kar sakte ho! *(Security rule: API keys kabhi localStorage ya Firestore mein save nahi hoti.)*`;
  }

  return pick([
    `*(Offline fallback)* Tumhara prompt mil gaya: *"${raw.slice(0, 140)}${raw.length > 140 ? '…' : ''}"*\n\nIs message ka live LLM answer pane ke liye **Settings → AI Providers** mein apna Node.js backend HTTPS URL connect karo.`,
    `*(Offline fallback)* Abhi backend connected nahi hai, isliye main real AI answer generate nahi kar sakta. **Settings → AI Providers (ROYAL AI Provider Center)** mein backend URL configure karke **Retry** dabao.`,
  ]);
}
