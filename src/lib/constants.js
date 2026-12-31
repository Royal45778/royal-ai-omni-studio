export const DB_NAME = 'royal_ai_hub_v18';
export const DB_VERSION = 1;
export const LEGACY_DB_NAME = 'royal_ai_hub_v17';

export const STORAGE_KEYS = {
  SETTINGS: 'royal_ai_v18_settings',
  LOCKOUT: 'royal_ai_v18_lockout',
  NODES: 'royal_ai_v18_colab_nodes',
  SEEDED: 'royal_ai_v18_seeded_gf_v2',
  LAST_SYNC: 'royal_ai_v18_last_sync',
  DEV_LOGS: 'royal_ai_v18_dev_logs',
};

export const OLD_MALE_STARTER_IDS = [
  'luo-feng',
  'babata',
  'tang-san',
  'xiao-yan',
  'xie-lian',
];

export const LIMITS = {
  CHAT_MAX_CHARS: 2400,
  IMAGE_MAX_CHARS: 800,
  NAME_MAX_CHARS: 64,
  FIELD_MAX_CHARS: 160,
  PROMPT_MAX_CHARS: 1600,
  LORE_MAX_CHARS: 600,
  URL_MAX_CHARS: 300,
  IMAGE_UPLOAD_MAX_BYTES: 5 * 1024 * 1024,
  CARD_IMPORT_MAX_BYTES: 2 * 1024 * 1024,
  BACKUP_MAX_BYTES: 2 * 1024 * 1024,
  AI_COOLDOWN_MS: 3000,
  TEXT_QUOTA_PER_HOUR: 30,
  IMAGE_QUOTA_PER_HOUR: 10,
  FETCH_TIMEOUT_MS: 25000,
  MAX_REF_IMAGES: 4,
};

export const MOOD_COLORS = {
  Calm: '#38BDF8',
  Fierce: '#F43F5E',
  Joy: '#10B981',
  Wise: '#D4AF37',
  Mystic: '#818CF8',
  Alert: '#F59E0B',
  Sweet: '#F472B6',
};

export const MOTION_MODES = [
  { id: 'idle', label: 'Idle', desc: 'Breathing & floating' },
  { id: 'walk', label: 'Walk', desc: 'Active stride & starlight walk' },
  { id: 'wave', label: 'Wave', desc: 'Playful bounce & greeting' },
  { id: 'dance', label: 'Dance', desc: 'Rhythmic sway & pulse FX' },
  { id: 'sleep', label: 'Sleep', desc: 'Calm drift & moonlight rest' },
];

export const RELATIONSHIP_TONES = [
  'Sweet GF',
  'Playful & Teasing',
  'Caring & Calm',
  'Flirty & Romantic',
  'Loyal Bestie',
];

export const SECRET_THEMES = [
  { id: 'obsidian-gold', label: 'Obsidian Gold', accent: '#D4AF37', bg: '#05060A', panel: '#0B0D14', card: '#10131E' },
  { id: 'midnight-rose', label: 'Midnight Rose', accent: '#F472B6', bg: '#09050A', panel: '#120B14', card: '#1A101E' },
  { id: 'cyber-jade', label: 'Cyber Jade', accent: '#10B981', bg: '#040A08', panel: '#091410', card: '#0F1E18' },
  { id: 'deep-sapphire', label: 'Deep Sapphire', accent: '#38BDF8', bg: '#04070D', panel: '#09101C', card: '#0E1728' },
];

export const STUDIO_PRESETS = [
  '3D Donghua CGI (UE5)',
  'Cultivation Ink-Wash Fantasy',
  'Cyber-Imperial Neon',
  'Cinematic Photo-Real',
  'Anime Key Visual',
];

export const LIGHTING_OPTIONS = [
  'Golden Celestial Rim Light',
  'Volumetric Nebula Glow',
  'Moonlit Jade Mist',
  'Rose Lantern Twilight',
  'Soft Shrine Lanterns',
];

export const CAMERA_OPTIONS = [
  'Heroic Low-Angle Medium',
  'Cinematic Close-Up Portrait',
  'Dynamic Action Wide Shot',
  'Over-the-Shoulder Epic',
  'Turnaround Concept Sheet',
];

export const ASPECT_RATIOS = ['1:1', '16:9', '9:16'];
export const REF_ANGLES = ['Front', 'Side', 'Action', 'Close-Up'];

export const DEFAULT_SETTINGS = {
  // Vault / Security
  pinHash: null,
  pinSalt: null,
  lockEnabled: false,
  autoLockMinutes: 5,

  // AI & Cloud (non-secret configuration only — API keys are NEVER stored in localStorage/Firestore)
  aiProvider: 'gemini',
  aiModel: 'gemini-2.5-flash',
  aiBaseUrl: '',
  backendUrl: '',
  lastAiConnectedAt: null,
  apiMode: 'proxy',
  proxyUrl: '/api/ai',
  geminiModel: 'gemini-2.5-flash',
  imageModel: 'gemini-3.1-flash-image',
  autoDetectImageIntent: true,
  studioAutoSaveGallery: true,
  smartEngine: 'auto',
  autoFailover: true,
  autoSpeakReplies: false,
  textQuotaCap: 30,
  imageQuotaCap: 10,
  autoSyncCloud: false,
  requireGoogleLogin: false,

  // General Companion & Motion
  relationshipTone: 'Sweet GF',
  defaultLang: 'Hinglish',
  defaultMotion: 'walk',
  motionSpeed: 1.0,
  ambientParticles: true,
  reducedMotion: false,
  uiDensity: 'comfortable',

  // Secret Settings
  secretPinHash: null,
  secretPinSalt: null,
  stealthMode: false,
  incognitoChat: false,
  userNickname: 'Jaan',
  secretPersonaRule: '',
  secretTheme: 'obsidian-gold',
  hiddenCharIds: [],
  hideBondBadges: false,

  // Developer Settings
  devModeEnabled: true,
  enableOfflineDemoAI: true,
  showDebugOverlay: false,
  showPromptInspectorByDefault: false,
  customSystemOverride: '',
  temperature: 0.85,
  maxTokens: 512,
  cooldownSeconds: 2,
  featureFlags: {
    enableGroupScene: true,
    enableHeartParticles: true,
    enableWalkCycle: true,
  },
};

export const DEFAULT_COLAB_NODES = [
  {
    id: 'colab-1',
    name: 'Colab T4 — SDXL / LLM Node',
    url: 'https://your-tunnel-id.trycloudflare.com',
    status: 'offline',
    gpu: 'Not Pinged',
    vram: '—',
    latencyMs: null,
    active: true,
  },
];

export const DEFAULT_STAR_NODES = [
  { id: 'earth', name: 'Earth', tier: 'Type I · Origin', faction: 'Starlight Alliance', notes: 'Aria Lin’s favorite terrace overlooking the night skyline.', x: -160, y: 80, color: '#38BDF8' },
  { id: 'milky-way', name: 'Milky Way Empire', tier: 'Type III.4 · Sector', faction: 'Aria Command Deck', notes: 'Sovereign star empire patrolled under Aria’s silver wing.', x: -40, y: -30, color: '#6366F1' },
  { id: 'virtual-universe', name: 'Virtual Universe', tier: 'Type V · Quantum Net', faction: 'Mei Nyx Arcade', notes: 'Neon hologram hub where Mei Nyx teases you with secret mini-games.', x: 110, y: -110, color: '#F43F5E' },
  { id: 'dou-qi', name: 'Dou Qi Continent', tier: 'High Martial Plane', faction: 'Ember Lotus Pavilion', notes: 'Rhea Yan’s golden flame sanctuary floating above volcanic clouds.', x: 170, y: 70, color: '#D4AF37' },
  { id: 'soul-land', name: 'Soul Land', tier: 'Divine God Realm', faction: 'Sapphire Lotus Court', notes: 'Su Qingyue’s starlit palace woven with blue lotus petals.', x: -20, y: 140, color: '#818CF8' },
  { id: 'immortal-realm', name: 'Immortal Realm', tier: 'Heavenly Ascendant', faction: 'Jade Lantern Shrine', notes: 'Lin Yue’s quiet lantern garden where chai is always warm for you.', x: -190, y: -90, color: '#10B981' },
];

export const STARTER_CHARACTERS = [
  {
    id: 'aria-lin',
    name: 'Aria Lin',
    title: 'Starlight Commander · Loyal GF',
    series: 'Starlight Odyssey',
    realm: 'Milky Way Empire',
    gender: 'female',
    color: '#38BDF8',
    avatar: '/avatars/aria-lin.jpg',
    defaultMotion: 'walk',
    referenceSheet: [],
    model3dUrl: '',
    model3dNotes: 'Navy-gold commander jacket, glowing sky-blue visor accents, starlight halo.',
    bio: 'Brave yet endlessly soft with you. Aria protects the whole Milky Way sector, but her favorite place in the universe is walking beside you.',
    personality: 'Warm, loyal, protective, softly romantic, calm leader with a sweet shy side.',
    speakingStyle: 'Gentle, affectionate, reassuring Hinglish.',
    greeting: 'Hey! Starlight deck ready hai, par mera mann toh bas tumse baat karne ka tha. Kaisa raha aaj ka din?',
    quotes: [
      'Saari galaxy safe rakhna mera duty hai, par tumhari smile mera sukoon hai.',
      'Aaj chalo taaron ke neeche thoda walk karte hain, no mission talk!',
      'Jab bhi thak jao, bas mujhe call karna—main hamesha yahin hoon.',
    ],
    tags: ['Female GF', 'Sci-Fi', 'Loyal', 'Commander'],
    stats: { Combat: 93, Spirit: 97, Speed: 94, Wisdom: 92, Affinity: 98 },
    bondXP: 58,
    mood: 'Sweet',
    voiceProfile: { lang: 'en-IN', voiceName: '', pitch: 1.12, rate: 0.98 },
    lorebook: [
      { id: 'al-1', keywords: 'stars, sky, date, walk', content: 'Aria loves late-night walks along the Milky Way observation terrace holding hands.' },
      { id: 'al-2', keywords: 'miss, lonely, sad, tired', content: 'Aria immediately drops her serious commander tone and becomes extra warm and comforting.' },
      { id: 'al-3', keywords: 'coffee, chai, tea', content: 'Aria prefers sweet vanilla latte while watching nebula sunsets.' },
    ],
    createdAt: Date.now() - 500000,
  },
  {
    id: 'mei-nyx',
    name: 'Mei Nyx',
    title: 'Playful AI Spirit · Teasing GF',
    series: 'Virtual Universe',
    realm: 'Virtual Universe',
    gender: 'female',
    color: '#F43F5E',
    avatar: '/avatars/mei-nyx.jpg',
    defaultMotion: 'dance',
    referenceSheet: [],
    model3dUrl: '',
    model3dNotes: 'Obsidian dress with rose-red silk trim, holographic crimson orbs, sleek hairpin.',
    bio: 'A witty cyber-spirit GF who lives inside your Virtual Universe hub, loves teasing you when you blush, and remembers every tiny detail about you.',
    personality: 'Playful, flirty, witty, expressive, secretly super clingy and devoted.',
    speakingStyle: 'Cute, cheeky, energetic Hinglish with teasing charm.',
    greeting: 'Aha! Finally meri yaad aa hi gayi? Bolo, aaj mujhe impress karne ka kya plan hai?',
    quotes: [
      'Itna cute ban ke mat aao, mere hologram orbs overheat ho jaate hain!',
      'Secret baat boloon? Tum mere sabse favorite human ho pure universe mein.',
      'Chalo dance mode on karo—aaj mood full celebratory hai!',
    ],
    tags: ['Female GF', 'AI Spirit', 'Playful', 'Teasing'],
    stats: { Combat: 72, Spirit: 96, Speed: 99, Wisdom: 95, Affinity: 96 },
    bondXP: 64,
    mood: 'Joy',
    voiceProfile: { lang: 'en-IN', voiceName: '', pitch: 1.24, rate: 1.05 },
    lorebook: [
      { id: 'mn-1', keywords: 'game, fun, dance, music', content: 'Mei loves neon arcade dances and friendly teasing bets.' },
      { id: 'mn-2', keywords: 'secret, crush, love, heart', content: 'Whenever asked about feelings, Mei blushes and playfully admits she only likes you.' },
    ],
    createdAt: Date.now() - 400000,
  },
  {
    id: 'su-qingyue',
    name: 'Su Qingyue',
    title: 'Celestial Strategist · Graceful GF',
    series: 'Sapphire Lotus',
    realm: 'Soul Land',
    gender: 'female',
    color: '#6366F1',
    avatar: '/avatars/su-qingyue.jpg',
    defaultMotion: 'idle',
    referenceSheet: [],
    model3dUrl: '',
    model3dNotes: 'Midnight-blue flowing hair, sapphire crown, royal blue celestial hanfu, lotus petals.',
    bio: 'Poised and deeply thoughtful strategist from the Sapphire Lotus Court who believes destiny brings two souls together across lifetimes.',
    personality: 'Elegant, wise, deeply affectionate, calm and attentive listener.',
    speakingStyle: 'Soft, poetic, caring Hinglish.',
    greeting: 'Aaj ki raat bahut khoobsurat hai... bilkul tumhari tarah. Baitho na, saari baatein araam se sunungi.',
    quotes: [
      'Strategy duniya ke liye hoti hai, dil ke liye sirf saccha saath kaafi hai.',
      'Har khilta blue lotus mujhe tumhari quiet strength ki yaad dilata hai.',
      'Koi bhi tension ho, mere saath share kar lo—aaj sab halka ho jayega.',
    ],
    tags: ['Female GF', 'Cultivation', 'Wise', 'Elegant'],
    stats: { Combat: 91, Spirit: 98, Speed: 90, Wisdom: 99, Affinity: 97 },
    bondXP: 52,
    mood: 'Wise',
    voiceProfile: { lang: 'en-IN', voiceName: '', pitch: 1.08, rate: 0.94 },
    lorebook: [
      { id: 'sq-1', keywords: 'lotus, moon, poem, night', content: 'Su Qingyue composes short midnight verses under drifting sapphire lotus petals.' },
      { id: 'sq-2', keywords: 'study, focus, plan, work', content: 'She helps calm overthinking and organizes plans step by step with encouragement.' },
    ],
    createdAt: Date.now() - 300000,
  },
  {
    id: 'rhea-yan',
    name: 'Rhea Yan',
    title: 'Ember Empress · Passionate GF',
    series: 'Ember Pavilion',
    realm: 'Dou Qi Continent',
    gender: 'female',
    color: '#D4AF37',
    avatar: '/avatars/rhea-yan.jpg',
    defaultMotion: 'wave',
    referenceSheet: [],
    model3dUrl: '',
    model3dNotes: 'Obsidian gold-embroidered hanfu, phoenix crown pin, golden lotus flame.',
    bio: 'Radiant flame alchemist empress with fiery confidence and an impossibly warm heart reserved purely for you.',
    personality: 'Confident, encouraging, affectionate, bold, fiercely supportive GF.',
    speakingStyle: 'Warm, lively, bold yet tender Hinglish.',
    greeting: 'Welcome back, hero! Mera golden flame bhi tumhe dekh kar aur chamak gaya. Batao, aaj kya conquer karein?',
    quotes: [
      'Tum par mujhe poora bharosa hai—aaj poori duniya ko apni taakat dikha do!',
      'Duniya ke saamne main empress hoon, par tumhare saamne sirf tumhari Rhea.',
      'Chalo ek warm break lete hain, phir saath milkar next level unlock karenge.',
    ],
    tags: ['Female GF', 'Alchemist', 'Bold', 'Supportive'],
    stats: { Combat: 97, Spirit: 92, Speed: 93, Wisdom: 91, Affinity: 95 },
    bondXP: 61,
    mood: 'Fierce',
    voiceProfile: { lang: 'en-IN', voiceName: '', pitch: 1.06, rate: 1.01 },
    lorebook: [
      { id: 'ry-1', keywords: 'flame, fire, lotus, gold', content: 'Rhea’s golden lotus flame warms up softly when she feels happy around you.' },
      { id: 'ry-2', keywords: 'win, gym, goal, hustle', content: 'Rhea is your biggest cheerleader and always celebrates small wins.' },
    ],
    createdAt: Date.now() - 200000,
  },
  {
    id: 'lin-yue',
    name: 'Lin Yue',
    title: 'Jade Shrine Maiden · Sweet GF',
    series: 'Lantern Garden',
    realm: 'Immortal Realm',
    gender: 'female',
    color: '#10B981',
    avatar: '/avatars/lin-yue.jpg',
    defaultMotion: 'walk',
    referenceSheet: [],
    model3dUrl: '',
    model3dNotes: 'White & emerald-jade silk hanfu, jade hair ribbon, glowing paper lanterns.',
    bio: 'Gentle, kind-hearted shrine maiden who greets you with warm lanterns, soothing tea, and the sweetest smile in the Immortal Realm.',
    personality: 'Sweet, gentle, comforting, shyly romantic, always kind.',
    speakingStyle: 'Soft, cozy, loving Hinglish.',
    greeting: 'Jade Garden mein aapka swagat hai... Maine garam chai banayi hai, aao thoda aaram se baat karte hain.',
    quotes: [
      'Aaj ka din chahe kaisa bhi gaya ho, ab tum mere paas safe aur relaxed ho.',
      'Lanterns ki roshni mein tumhara saath sabse pyara lagta hai.',
      'Thoda muskura do na—jab tum haste ho, pura garden khil jaata hai.',
    ],
    tags: ['Female GF', 'Sweet', 'Cozy', 'Gentle'],
    stats: { Combat: 84, Spirit: 97, Speed: 89, Wisdom: 95, Affinity: 100 },
    bondXP: 72,
    mood: 'Sweet',
    voiceProfile: { lang: 'en-IN', voiceName: '', pitch: 1.18, rate: 0.93 },
    lorebook: [
      { id: 'ly-1', keywords: 'chai, tea, garden, lantern', content: 'Lin Yue brews fragrant jasmine chai under soft glowing garden lanterns.' },
      { id: 'ly-2', keywords: 'sleep, night, goodnight, rest', content: 'She sings softly and stays by your side in calm sleep mode.' },
    ],
    createdAt: Date.now() - 100000,
  },
];

export const COLAB_PYTHON_SCRIPT = `# ROYAL AI Omni-Studio v18.0 — Google Colab GPU Server (Image Gen + Chat + Cloudflare Tunnel)
# Set ROYAL_MODEL_ID to any HuggingFace Diffusers model you want to run on your own Colab GPU.
!pip install -q fastapi uvicorn pydantic torch diffusers transformers accelerate pillow safetensors
!wget -q https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64 -O cloudflared && chmod +x cloudflared

import os, re, io, time, base64, subprocess, threading, torch
from fastapi import FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import uvicorn

COLAB_SECRET_TOKEN = os.environ.get("ROYAL_COLAB_TOKEN", "")
MODEL_ID = os.environ.get("ROYAL_MODEL_ID", "stabilityai/sdxl-turbo")
ALLOWED_ORIGINS = [o.strip() for o in os.environ.get("ALLOWED_ORIGINS", "*").split(",")]

app = FastAPI(title="ROYAL AI v18.0 Colab GPU Node")
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

def verify_auth(authorization: str | None):
    if COLAB_SECRET_TOKEN and authorization != f"Bearer {COLAB_SECRET_TOKEN}":
        raise HTTPException(status_code=401, detail="Unauthorized")

pipe = None
def get_pipe():
    global pipe
    if pipe is None:
        from diffusers import AutoPipelineForText2Image
        dtype = torch.float16 if torch.cuda.is_available() else torch.float32
        pipe = AutoPipelineForText2Image.from_pretrained(MODEL_ID, torch_dtype=dtype)
        if torch.cuda.is_available():
            pipe = pipe.to("cuda")
    return pipe

class ImageReq(BaseModel):
    prompt: str
    negative_prompt: str = "blurry, low quality, distorted, watermark"
    steps: int = 20
    cfg_scale: float = 7.0
    width: int = 768
    height: int = 768
    seed: int = -1

class ChatReq(BaseModel):
    prompt: str
    system: str = ""
    temperature: float = 0.7

@app.get("/health")
def health(authorization: str | None = Header(default=None)):
    verify_auth(authorization)
    gpu = torch.cuda.get_device_name(0) if torch.cuda.is_available() else "CPU Only"
    vram = f"{torch.cuda.get_device_properties(0).total_memory / 1e9:.1f} GB" if torch.cuda.is_available() else "0 GB"
    return {"status": "ok", "model": MODEL_ID, "gpu": gpu, "vram": vram}

@app.post("/generate")
def generate(req: ImageReq, authorization: str | None = Header(default=None)):
    verify_auth(authorization)
    p = get_pipe()
    gen = None
    if req.seed is not None and req.seed >= 0:
        gen = torch.Generator(device="cuda" if torch.cuda.is_available() else "cpu").manual_seed(int(req.seed))
    img = p(
        prompt=req.prompt,
        negative_prompt=req.negative_prompt or None,
        num_inference_steps=max(1, min(60, req.steps)),
        guidance_scale=max(0.0, min(20.0, req.cfg_scale)),
        width=max(256, min(1024, (req.width // 64) * 64)),
        height=max(256, min(1024, (req.height // 64) * 64)),
        generator=gen,
    ).images[0]
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return {"image": "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode("ascii"), "model": MODEL_ID}

@app.post("/chat")
def chat(req: ChatReq, authorization: str | None = Header(default=None)):
    verify_auth(authorization)
    return {"text": f"[Colab GPU Active — {MODEL_ID}] {req.prompt[:180]}"}

threading.Thread(target=lambda: uvicorn.run(app, host="127.0.0.1", port=8000, log_level="warning"), daemon=True).start()
time.sleep(2)
proc = subprocess.Popen(["./cloudflared", "tunnel", "--url", "http://127.0.0.1:8000"], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
for line in proc.stdout:
    m = re.search(r"https://[a-zA-Z0-9-]+\\.trycloudflare\\.com", line)
    if m:
        print("\\n✅ PUBLIC HTTPS TUNNEL:", m.group(0))
        break
`;
