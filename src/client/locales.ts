/**
 * Settings-section copy for the Moonset plugin — data only.
 *
 * One namespace (`settings.moonset`), two complete dictionaries. The key set is
 * exactly what the section renders: a title, one line of description, the
 * three choices, and (M5.3) the status line's phrases. `zh` defines the key
 * union ({@link MoonsetLocaleKey}) and `en` mirrors it — `ctx.locale.register`
 * type-checks that mirror at the call site, so a key added to one dictionary
 * and not the other is a compile error rather than a raw key on screen.
 *
 * The status line (M5.3) composes its four facts from these phrases rather than
 * carrying one pre-baked sentence per combination: the choice's own word is the
 * button's copy (`option.*`, reused so the highlight and the status can never
 * disagree), and `status.*` supplies the three labels plus the `off` line.
 * The separator is punctuation, not copy — it lives in `choice.ts`.
 *
 * The namespace is namespaced like everything else this plugin owns (D3): a
 * peer language pack or theme plugin cannot collide with it by accident.
 */

/** The locale namespace owned by this plugin. */
export const MOONSET_LOCALE_NS = 'settings.moonset'

/** Simplified Chinese dictionary (the key-set source of truth). */
export const zh = {
  'section.title': 'Moonset 主题',
  'section.description': '选择月落配色的浅色或深色；「跟随系统」会套用 Moonset 自己的浅深两层，由系统决定当前用哪一层。选择保存在本插件自己的设置里，重启后自动恢复；未选择时继续使用官方主题。',
  'option.light': '浅色',
  'option.dark': '深色',
  'option.follow': '跟随系统',
  // ── M5.3 status line ─────────────────────────────────────────────────────
  'status.off': '未选择（官方主题）',
  'status.official': '官方偏好',
  'status.scheme.light': '当前方案 浅色',
  'status.scheme.dark': '当前方案 深色',
  'status.layer.on': '覆盖层 已挂载',
  'status.layer.off': '覆盖层 未挂载',
  // ── M2: 地面范围 / 光晕开关 / 强度 ──────────────────────────────────────
  'glow.title': '环境光晕',
  'glow.on': '开',
  'glow.off': '关',
  'glow.scope.title': '地面范围',
  'glow.scope.conversation': '会话区',
  'glow.scope.main': '主区',
  'glow.scope.all': '全透',
  'glow.strength': '强度',
  'glow.light.title': '浅色光晕',
  'glow.dark.title': '深色光晕',
  'glow.hue.accent': '强调',
  'glow.hue.soft': '柔和',
  'glow.hue.night': '夜空蓝',
  'glow.hint': '会话区：只透会话列；主区：再透外壳与三列（侧栏仍有自己的面）；全透：连侧栏与底部一起透。浅色与深色各自一套色相与强度；强度 0 等于只剩底色；琥珀只出现在浅色，不随色相变。',
  // ── 0.1.4 M1: 玻璃材质 ────────────────────────────────────────────────────
  'glass.title': '玻璃材质',
  'glass.on': '开',
  'glass.off': '关',
  'glass.blur': '模糊',
  'glass.hint': '半透明 + 背景模糊画在输入卡上，所以会话里的光晕与滚动中的正文会从卡片身后透出来；模糊 0 只剩半透明底色（老旧显卡/compositing 不可用时的保底）。只做输入卡这一面，侧栏与顶栏在后续版本。',
  // ── 0.1.10 M3/M4: 署名与两个链接 ──────────────────────────────────────────
  'section.credit': 'Moonset 由用户与 AI 协作开发：配色沿用原作者的取值，代码与文档在人机往复中完成。欢迎使用AI提 issue、PR；觉得有用，点个 star 就是最好的支持',
  'section.links.github': 'GitHub',
  'section.links.issues': '问题反馈',
  // ── 0.1.12: 输入卡内联统计药丸 ───────────────────────────────────────────
  'stats.turns': '轮',
  'stats.steps': '步',
  'stats.cacheHit': '缓存命中',
  'stats.cachedShort': '缓存',
  'stats.activity.title': '会话统计',
  'stats.activity.llm': '模型耗时',
  'stats.activity.tool': '工具耗时',
  'stats.activity.ttft': '首字延迟',
  'stats.activity.speed': '生成速度',
  'stats.usage.title': 'Token 用量',
  'stats.usage.input': '输入',
  'stats.usage.cacheRead': '缓存读取',
  'stats.usage.cacheWrite': '缓存写入',
  'stats.usage.output': '输出',
  'stats.context.title': '上下文',
  'stats.context.system': '系统提示',
  'stats.context.tools': '工具',
  'stats.context.messages': '对话',
  // ── 0.1.13: 紧凑标题栏 ─────────────────────────────────────────────────
  'compactHeader.title': '紧凑标题栏',
  'compactHeader.on': '开',
  'compactHeader.off': '关',
  'compactHeader.hint': '将会话标题、模式徽章与视图标签（对话/上下文/编队/统计）收拢为单行紧凑胶囊栏（Windows 下合并双行均衡压缩至 35+35=70px 并与侧栏品牌区齐平，非 Windows 为 44px），并把工作区收束为双圆角内嵌卡片、融入双行无缝外壳；Windows 下顶部原生标题条缩至 35px 且作为唯一拖拽区。',
} as const

/** English dictionary — every `zh` key, no extras (checked at registration). */
export const en = {
  'section.title': 'Moonset theme',
  'section.description': 'Pick the Moonset light or dark palette. "Follow system" stacks Moonset\'s own light and dark halves and lets the OS decide which one is live. The choice is stored in this plugin\'s own settings and restored on restart; until you pick one, the official theme stays in charge.',
  'option.light': 'Light',
  'option.dark': 'Dark',
  'option.follow': 'Follow system',
  // ── M5.3 status line ─────────────────────────────────────────────────────
  'status.off': 'No choice (official theme)',
  'status.official': 'Official preference',
  'status.scheme.light': 'Scheme light',
  'status.scheme.dark': 'Scheme dark',
  'status.layer.on': 'Layer attached',
  'status.layer.off': 'Layer detached',
  // ── M2: ground scope / glow switch / strength ─────────────────────────────
  'glow.title': 'Environment glow',
  'glow.on': 'On',
  'glow.off': 'Off',
  'glow.scope.title': 'Ground scope',
  'glow.scope.conversation': 'Conversation',
  'glow.scope.main': 'Main',
  'glow.scope.all': 'All',
  'glow.strength': 'Strength',
  'glow.light.title': 'Light ground',
  'glow.dark.title': 'Dark ground',
  'glow.hue.accent': 'Accent',
  'glow.hue.soft': 'Soft',
  'glow.hue.night': 'Night blue',
  'glow.hint': 'Conversation keeps the glow to the conversation column; Main lets the shell and the three columns through (the sidebar keeps its own surface); All is fully transparent, sidebar and bottom included. Light and dark grounds each have their own hue and strength; strength 0 leaves only the base colour, and the amber glint belongs to the light scheme only.',
  // ── 0.1.4 M1: glass material ──────────────────────────────────────────────
  'glass.title': 'Glass material',
  'glass.on': 'On',
  'glass.off': 'Off',
  'glass.blur': 'Blur',
  'glass.hint': 'A translucent, background-blurred plane on the input card, so the glow and the transcript scrolling behind it show through; blur 0 leaves the translucent fill only (the fallback when compositing is unavailable). This release does the input card only; the sidebar and the top bar follow.',
  // ── 0.1.10 M3/M4: credit and the two links ────────────────────────────────
  'section.credit': 'Moonset is built by a user and an AI working together: the palette follows the original author\'s values, the code and docs came out of that back-and-forth. Issues and PRs raised with AI are welcome; if it helps you, a star is the best support',
  'section.links.github': 'GitHub',
  'section.links.issues': 'Issues',
  // ── 0.1.12: inline composer toolbar stats pills ───────────────────────────
  'stats.turns': 't',
  'stats.steps': 's',
  'stats.cacheHit': 'Cache hit',
  'stats.cachedShort': 'cache',
  'stats.activity.title': 'Session stats',
  'stats.activity.llm': 'LLM time',
  'stats.activity.tool': 'Tool time',
  'stats.activity.ttft': 'TTFT',
  'stats.activity.speed': 'Speed',
  'stats.usage.title': 'Token usage',
  'stats.usage.input': 'Input',
  'stats.usage.cacheRead': 'Cache read',
  'stats.usage.cacheWrite': 'Cache write',
  'stats.usage.output': 'Output',
  'stats.context.title': 'Context',
  'stats.context.system': 'System',
  'stats.context.tools': 'Tools',
  'stats.context.messages': 'Messages',
  // ── 0.1.13: compact titlebar-integrated header ──────────────────────────
  'compactHeader.title': 'Compact titlebar',
  'compactHeader.on': 'On',
  'compactHeader.off': 'Off',
  'compactHeader.hint': 'Merges the session title, mode badge, and view tabs into a compact single-row capsule bar (44px, or a balanced 35+35=70px two-row header on Windows aligned with the sidebar brand row), framing the workspace in a top-rounded inset card inside a seamless two-row shell; on Windows, the native titlebar shrinks to 35px and remains the sole drag region.',
} as const

/** Every key the section renders (the namespace's dictionary union). */
export type MoonsetLocaleKey = keyof typeof zh
