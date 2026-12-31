// 100 real functional workspace settings organized into 10 categories (10 each).
// Every setting persists cleanly in localStorage via `settings` and drives real UI,
// CSS custom properties, chat, Colab image studio, voice, privacy, or developer behavior.

export const SETTINGS_CATEGORIES = [
  { id: 'appearance', label: 'Appearance', icon: 'Palette', desc: 'Theme, blur, radius, contrast & surface styling' },
  { id: 'typography', label: 'Typography', icon: 'Type', desc: 'Fonts, scale, spacing, line height & reading width' },
  { id: 'layout', label: 'Layout & Nav', icon: 'Layout', desc: 'Sidebar, header, density, borders & grid behavior' },
  { id: 'chat', label: 'AI Chat', icon: 'MessageSquare', desc: 'Composer, timestamps, markdown, memory & formatting' },
  { id: 'ai', label: 'AI Engine', icon: 'Cpu', desc: 'Models, temperature, tokens, cooldown & retry limits' },
  { id: 'colab', label: 'Colab Image', icon: 'Image', desc: 'Endpoint defaults, resolution, steps, CFG & seed' },
  { id: 'studio', label: 'Studio FX', icon: 'Sliders', desc: 'Grading, watermark, aspect, slideshow & export quality' },
  { id: 'voice', label: 'Voice & Audio', icon: 'Volume2', desc: 'TTS voice rate, pitch, auto-speak & chime alerts' },
  { id: 'security', label: 'Privacy & Lock', icon: 'Shield', desc: 'Stealth blur, incognito, auto-lock & cloud sync' },
  { id: 'developer', label: 'Developer', icon: 'Terminal', desc: 'Debug overlay, FPS, logging, cache & safety flags' },
];

export const SETTINGS_CATALOG = [
  // 1. APPEARANCE (10)
  { key: 'secretTheme', cat: 'appearance', label: 'Color Theme Preset', type: 'select', default: 'obsidian-gold', options: ['obsidian-gold', 'midnight-rose', 'cyber-jade', 'deep-sapphire'] },
  { key: 'customAccentColor', cat: 'appearance', label: 'Custom Accent Hex', type: 'color', default: '#D4AF37' },
  { key: 'uiGlassBlur', cat: 'appearance', label: 'Glass Blur (px)', type: 'range', min: 0, max: 32, step: 2, default: 16 },
  { key: 'uiCardRadius', cat: 'appearance', label: 'Card Corner Radius (px)', type: 'range', min: 4, max: 28, step: 2, default: 16 },
  { key: 'uiHighContrast', cat: 'appearance', label: 'High Contrast Mode', type: 'bool', default: false },
  { key: 'uiGrayscale', cat: 'appearance', label: 'Grayscale Display Filter', type: 'bool', default: false },
  { key: 'uiSepia', cat: 'appearance', label: 'Warm Sepia Night Tint', type: 'bool', default: false },
  { key: 'uiBrightness', cat: 'appearance', label: 'Surface Brightness (%)', type: 'range', min: 70, max: 130, step: 5, default: 100 },
  { key: 'uiBorderGlow', cat: 'appearance', label: 'Accent Border Glow', type: 'bool', default: false },
  { key: 'ambientParticles', cat: 'appearance', label: 'Ambient Background Glow', type: 'bool', default: true },

  // 2. TYPOGRAPHY (10)
  { key: 'uiFontFamily', cat: 'typography', label: 'Primary Font Stack', type: 'select', default: 'sans', options: ['sans', 'mono', 'serif', 'system'] },
  { key: 'uiFontScale', cat: 'typography', label: 'Interface Font Scale (%)', type: 'range', min: 85, max: 125, step: 5, default: 100 },
  { key: 'chatLineHeight', cat: 'typography', label: 'Message Line Height', type: 'range', min: 1.2, max: 2.0, step: 0.1, default: 1.5 },
  { key: 'uiLetterSpacing', cat: 'typography', label: 'Letter Spacing (px)', type: 'range', min: -0.5, max: 2.0, step: 0.25, default: 0 },
  { key: 'uiHeadingUppercase', cat: 'typography', label: 'Uppercase Section Titles', type: 'bool', default: false },
  { key: 'uiTabularNums', cat: 'typography', label: 'Tabular Numeric Counters', type: 'bool', default: true },
  { key: 'chatCodeFontSize', cat: 'typography', label: 'Code Block Font Size (px)', type: 'range', min: 10, max: 18, step: 1, default: 12 },
  { key: 'chatBoldLinks', cat: 'typography', label: 'Underline All Links', type: 'bool', default: false },
  { key: 'uiWideReading', cat: 'typography', label: 'Expanded Reading Width', type: 'bool', default: false },
  { key: 'uiSmoothFonts', cat: 'typography', label: 'Subpixel Font Smoothing', type: 'bool', default: true },

  // 3. LAYOUT & NAV (10)
  { key: 'reducedMotion', cat: 'layout', label: 'Reduce UI Animations', type: 'bool', default: false },
  { key: 'compactDensity', cat: 'layout', label: 'Compact Spacing Density', type: 'bool', default: false },
  { key: 'sidebarDefaultCollapsed', cat: 'layout', label: 'Start Sidebar Collapsed', type: 'bool', default: false },
  { key: 'showMobileBottomBar', cat: 'layout', label: 'Show Mobile Bottom Bar', type: 'bool', default: true },
  { key: 'stickyHeader', cat: 'layout', label: 'Sticky Top Header Bar', type: 'bool', default: true },
  { key: 'showStatusBadges', cat: 'layout', label: 'Show Sidebar Status Card', type: 'bool', default: true },
  { key: 'showCmdShortcutHint', cat: 'layout', label: 'Show ⌘K Search Button', type: 'bool', default: true },
  { key: 'flatSurfaceMode', cat: 'layout', label: 'Flat Minimalist Cards', type: 'bool', default: false },
  { key: 'hideScrollbars', cat: 'layout', label: 'Subtle Thin Scrollbars', type: 'bool', default: true },
  { key: 'rememberLastTab', cat: 'layout', label: 'Remember Last Open Tab', type: 'bool', default: true },

  // 4. AI CHAT (10)
  { key: 'defaultLang', cat: 'chat', label: 'Default Reply Language', type: 'select', default: 'Hinglish', options: ['Hinglish', 'Hindi', 'English'] },
  { key: 'userNickname', cat: 'chat', label: 'Display Name / Nickname', type: 'text', default: '', placeholder: 'Optional name' },
  { key: 'chatEnterToSend', cat: 'chat', label: 'Enter Key Sends Message', type: 'bool', default: true },
  { key: 'chatShowTimestamps', cat: 'chat', label: 'Show Message Timestamps', type: 'bool', default: false },
  { key: 'chatShowEngineTag', cat: 'chat', label: 'Show AI Engine Badge', type: 'bool', default: true },
  { key: 'chatShowQuickPrompts', cat: 'chat', label: 'Show Starter Prompt Chips', type: 'bool', default: true },
  { key: 'chatAutoScroll', cat: 'chat', label: 'Auto-Scroll to New Replies', type: 'bool', default: true },
  { key: 'chatHistoryWindow', cat: 'chat', label: 'Context History Turns', type: 'range', min: 2, max: 30, step: 2, default: 10 },
  { key: 'chatMaxBubblePct', cat: 'chat', label: 'Max Bubble Width (%)', type: 'range', min: 60, max: 98, step: 2, default: 82 },
  { key: 'chatWordCountBadge', cat: 'chat', label: 'Show Composer Char Count', type: 'bool', default: false },

  // 5. AI ENGINE (10)
  { key: 'apiMode', cat: 'ai', label: 'API Routing Mode', type: 'select', default: 'proxy', options: ['proxy', 'direct', 'colab'] },
  { key: 'proxyUrl', cat: 'ai', label: 'Proxy / Backend URL', type: 'text', default: '/api/ai', placeholder: '/api/ai' },
  { key: 'geminiModel', cat: 'ai', label: 'Text Model Name', type: 'select', default: 'gemini-2.5-flash', options: ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.0-flash'] },
  { key: 'imageModel', cat: 'ai', label: 'Cloud Image Model', type: 'select', default: 'gemini-2.5-flash-image', options: ['gemini-2.5-flash-image', 'imagen-3.0'] },
  { key: 'temperature', cat: 'ai', label: 'Creativity (Temperature)', type: 'range', min: 0.0, max: 1.5, step: 0.05, default: 0.85 },
  { key: 'maxTokens', cat: 'ai', label: 'Max Output Tokens', type: 'range', min: 128, max: 4096, step: 128, default: 512 },
  { key: 'cooldownSeconds', cat: 'ai', label: 'Request Cooldown (sec)', type: 'range', min: 0, max: 15, step: 1, default: 2 },
  { key: 'textQuotaCap', cat: 'ai', label: 'Hourly Text Quota Cap', type: 'range', min: 10, max: 300, step: 10, default: 60 },
  { key: 'imageQuotaCap', cat: 'ai', label: 'Hourly Image Quota Cap', type: 'range', min: 5, max: 120, step: 5, default: 20 },
  { key: 'enableOfflineDemoAI', cat: 'ai', label: 'Offline Smart Fallback', type: 'bool', default: true },

  // 6. COLAB IMAGE (10)
  { key: 'colabUrl', cat: 'colab', label: 'Colab Tunnel Base URL', type: 'text', default: '', placeholder: 'https://xxxx.trycloudflare.com' },
  { key: 'colabEndpointPath', cat: 'colab', label: 'Image Route Path', type: 'text', default: '/generate', placeholder: '/generate' },
  { key: 'colabModelId', cat: 'colab', label: 'Preferred Model ID', type: 'text', default: 'stabilityai/sdxl-turbo', placeholder: 'org/model-name' },
  { key: 'colabDefaultSteps', cat: 'colab', label: 'Default Inference Steps', type: 'range', min: 4, max: 60, step: 2, default: 24 },
  { key: 'colabDefaultCfg', cat: 'colab', label: 'Default CFG Guidance', type: 'range', min: 1.0, max: 15.0, step: 0.5, default: 7.0 },
  { key: 'colabWidth', cat: 'colab', label: 'Output Width (px)', type: 'select', default: '768', options: ['512', '768', '1024'] },
  { key: 'colabHeight', cat: 'colab', label: 'Output Height (px)', type: 'select', default: '768', options: ['512', '768', '1024'] },
  { key: 'colabSampler', cat: 'colab', label: 'Default Sampler', type: 'select', default: 'euler_a', options: ['euler_a', 'dpmpp_2m', 'ddim', 'lcm'] },
  { key: 'colabNegPrompt', cat: 'colab', label: 'Default Negative Prompt', type: 'text', default: 'blurry, low quality, distorted, watermark', placeholder: 'Things to avoid...' },
  { key: 'colabAutoSaveGallery', cat: 'colab', label: 'Auto-Save Colab Renders', type: 'bool', default: true },

  // 7. STUDIO FX (10)
  { key: 'studioDefaultAspect', cat: 'studio', label: 'Default Canvas Aspect', type: 'select', default: '1:1', options: ['1:1', '16:9', '9:16'] },
  { key: 'studioAutoWatermark', cat: 'studio', label: 'Enable Watermark Default', type: 'bool', default: false },
  { key: 'studioGoldFrame', cat: 'studio', label: 'Enable Gold Frame Border', type: 'bool', default: true },
  { key: 'studioBokehFx', cat: 'studio', label: 'Enable Bokeh Lighting FX', type: 'bool', default: true },
  { key: 'studioLetterbox', cat: 'studio', label: 'Enable Cinema Letterbox', type: 'bool', default: false },
  { key: 'studioPngQuality', cat: 'studio', label: 'Export JPEG/WebP Quality', type: 'range', min: 50, max: 100, step: 5, default: 92 },
  { key: 'studioSlideDuration', cat: 'studio', label: 'Slideshow Seconds / Frame', type: 'range', min: 1, max: 10, step: 1, default: 3 },
  { key: 'studioShowCompare', cat: 'studio', label: 'Show Before/After Slider', type: 'bool', default: true },
  { key: 'studioDefaultBright', cat: 'studio', label: 'Default Brightness (%)', type: 'range', min: 70, max: 130, step: 2, default: 102 },
  { key: 'studioDefaultContrast', cat: 'studio', label: 'Default Contrast (%)', type: 'range', min: 70, max: 140, step: 2, default: 110 },

  // 8. VOICE & AUDIO (10)
  { key: 'autoSpeakReplies', cat: 'voice', label: 'Auto-Speak AI Replies', type: 'bool', default: false },
  { key: 'voiceRate', cat: 'voice', label: 'Speech Rate', type: 'range', min: 0.6, max: 1.8, step: 0.1, default: 1.0 },
  { key: 'voicePitch', cat: 'voice', label: 'Speech Pitch', type: 'range', min: 0.6, max: 1.6, step: 0.1, default: 1.0 },
  { key: 'voiceVolume', cat: 'voice', label: 'Speech Volume', type: 'range', min: 0.1, max: 1.0, step: 0.1, default: 0.9 },
  { key: 'uiSoundChimes', cat: 'voice', label: 'UI Notification Chimes', type: 'bool', default: false },
  { key: 'toastDurationMs', cat: 'voice', label: 'Toast Auto-Hide (ms)', type: 'range', min: 1500, max: 7000, step: 500, default: 3200 },
  { key: 'toastPosition', cat: 'voice', label: 'Toast Screen Position', type: 'select', default: 'bottom-right', options: ['bottom-right', 'top-right', 'bottom-left'] },
  { key: 'showCopyConfirm', cat: 'voice', label: 'Show Copy Confirmation', type: 'bool', default: true },
  { key: 'stripMarkdownInTts', cat: 'voice', label: 'Strip Markdown for Voice', type: 'bool', default: true },
  { key: 'soundOnError', cat: 'voice', label: 'Chime on Error Alert', type: 'bool', default: false },

  // 9. PRIVACY & LOCK (10)
  { key: 'stealthMode', cat: 'security', label: 'Stealth Blur Mode', type: 'bool', default: false },
  { key: 'incognitoChat', cat: 'security', label: 'Incognito (No Chat Save)', type: 'bool', default: false },
  { key: 'disguiseTabTitle', cat: 'security', label: 'Disguise Tab as "Notes"', type: 'bool', default: false },
  { key: 'autoLockMinutes', cat: 'security', label: 'Auto-Lock Idle (min)', type: 'range', min: 0, max: 60, step: 5, default: 5 },
  { key: 'requireGoogleLogin', cat: 'security', label: 'Google Login Launch Gate', type: 'bool', default: false },
  { key: 'autoSyncCloud', cat: 'security', label: 'Auto-Sync Vault to Cloud', type: 'bool', default: false },
  { key: 'clearSecretsOnHide', cat: 'security', label: 'Clear RAM Keys on Lock', type: 'bool', default: true },
  { key: 'disableExternalImages', cat: 'security', label: 'Block External Image URLs', type: 'bool', default: false },
  { key: 'confirmBeforeClear', cat: 'security', label: 'Confirm Before Clear Chat', type: 'bool', default: true },
  { key: 'maskColabToken', cat: 'security', label: 'Mask Bearer Tokens in UI', type: 'bool', default: true },

  // 10. DEVELOPER (10)
  { key: 'showDebugOverlay', cat: 'developer', label: 'Floating FPS Debug HUD', type: 'bool', default: false },
  { key: 'devVerboseLogs', cat: 'developer', label: 'Verbose Console Logging', type: 'bool', default: false },
  { key: 'devMaxLogEntries', cat: 'developer', label: 'Max Event Log Entries', type: 'range', min: 20, max: 300, step: 20, default: 100 },
  { key: 'devFetchTimeoutMs', cat: 'developer', label: 'API Timeout (ms)', type: 'range', min: 5000, max: 60000, step: 5000, default: 25000 },
  { key: 'devAutoFailover', cat: 'developer', label: 'Auto Failover to Offline', type: 'bool', default: true },
  { key: 'devShowStateJson', cat: 'developer', label: 'Show Live State JSON', type: 'bool', default: true },
  { key: 'devEnablePwaCache', cat: 'developer', label: 'Enable Offline SW Cache', type: 'bool', default: true },
  { key: 'devLogNetworkErrors', cat: 'developer', label: 'Log HTTP Status Failures', type: 'bool', default: true },
  { key: 'devShowRenderMs', cat: 'developer', label: 'Show Render Timing Hints', type: 'bool', default: false },
  { key: 'devStrictValidation', cat: 'developer', label: 'Strict URL Input Guards', type: 'bool', default: true },
];

export function buildDefaultCatalogSettings() {
  const out = {};
  for (const s of SETTINGS_CATALOG) out[s.key] = s.default;
  return out;
}
