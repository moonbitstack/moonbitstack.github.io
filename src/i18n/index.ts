export type Lang = 'en' | 'zh'

export const STORAGE_LANG = 'ms:lang'
export const STORAGE_THEME = 'ms:theme'
export const STORAGE_TZ = 'ms:tz'
export const STORAGE_SKIN = 'ms:skin'

export type Skin = 'yggdrasil' | 'gallery' | 'vinyl'

export const dict = {
  en: {
    tagline: 'A stack of MoonBit libraries: web services, data, protocols, surfaces and inference.',
    copy: 'copy',
    copied: 'copied',
    copyLabel: 'Copy the install command',
    findPlaceholder: 'Find a module',
    findEmpty: 'No module goes by that name. Try what it does instead.',
    of: 'of',
    inDesign: 'in design',
    docs: 'documentation',
    arch: 'architecture',
    github: 'github',
    mooncakes: 'mooncakes',
    moonbit: 'moonbit',
    home: 'index',
    ltsTitle: 'long-term support: the interface is settled, releases fix bugs',
    after: 'after',
    themeLabel: 'Colour scheme',
    tzLabel: 'Time zone',
    langLabel: 'Language',
    skinLabel: 'Exhibition skin',
    skins: {
      yggdrasil: 'Yggdrasil',
      gallery: 'Gallery',
      vinyl: 'Vinyl',
    },
    themes: {
      system: 'system',
      light: 'light',
      dark: 'dark',
      scheduled: 'scheduled',
    },
    tally: (all: number, pub: number, lts: number, planned: number) =>
      `${all} modules in all. ${pub} are published, ${lts} of them on long-term support. ${planned} have their design settled and no release yet. Two are not published: the template every repository starts from, and an example that runs nine of them at once.`,
    footer:
      'Everything here is Apache-2.0, published on mooncakes under moonbitstack/, and developed at github.com/moonbitstack. A module marked LTS has a settled interface: its later releases fix bugs. A module marked in design has a written specification and no release yet.',
    treeTitle: 'Yggdrasil · Stack Topology',
    treeCanopy: 'Canopy · L6–L8 Frameworks, Agents & Apps',
    treeTrunk: 'Narrow-Waist Trunk · L3–L5 Protocols, I/O & Surfaces',
    treeRoots: 'Roots · L1–L2 Atoms, Formats & Formal Safety',
    treeHint: 'Select a stratum to jump, or open the interactive graph.',
    archTitle: 'Architecture Graph',
    archLead: 'Zero-backend interactive dependency map exported from the canonical architecture snapshot.',
    archAllLayers: 'All layers',
    archAllGroups: 'All domains',
    archSearch: 'Filter modules…',
    archReset: 'Reset view',
    archSelectHint: 'Click or hover any node to highlight its upstream and downstream dependency cone.',
    archUpstream: 'Upstream',
    archDownstream: 'Downstream',
    archContracts: 'Contracts',
    archPatterns: 'Patterns',
    archOpenDocs: 'Open docs',
    archOpenRepo: 'Open repo',
    notFoundTitle: 'Not here.',
    notFoundBody: 'No page at this address.',
    notFoundBack: 'The index',
    notFoundSuffix: 'lists every library.',
    groups: {
      web: { title: 'Web', note: 'Servers, frameworks, and the seam between them.' },
      net: { title: 'Protocols', note: 'State machines that take bytes and hand back events, and the services standing on them.' },
      data: { title: 'Data', note: 'One interface, eight database drivers that speak the wire themselves, the mapper above them, and four vector stores.' },
      systems: { title: 'Systems', note: 'Replication, discovery, queues and telemetry, and agents with the models, memory and protocols they use.' },
      ui: { title: 'Surface', note: 'Two toolkits: one draws in a terminal, one draws pixels.' },
      infer: { title: 'Inference', note: 'Running a model, and the libraries underneath it down to the GPU.' },
      learn: { title: 'Learning', note: 'Differentiation, deep and classical models, and the data work around them.' },
      sci: { title: 'Computation', note: 'Numerical work, starting with motion control.' },
      game: { title: 'Games', note: 'An engine made of parts that each stand on their own.' },
      format: { title: 'Formats', note: 'Text and binary formats, read and written back.' },
      base: { title: 'Foundations', note: 'What everything above is allowed to depend on.' },
      start: { title: 'Beginning', note: 'Not published: one to copy from, one to read.' },
    },
  },
  zh: {
    tagline: 'MoonBit 全栈基础库集合：Web 服务、数据、协议、界面与推理。',
    copy: '复制',
    copied: '已复制',
    copyLabel: '复制安装命令',
    findPlaceholder: '搜索模块',
    findEmpty: '没有匹配的模块，可尝试搜索其功能。',
    of: '/',
    inDesign: '设计中',
    docs: '文档站',
    arch: '架构图谱',
    github: 'GitHub',
    mooncakes: 'mooncakes',
    moonbit: 'MoonBit',
    home: '目录首页',
    ltsTitle: '长期支持：接口已定型，后续版本只修缺陷',
    after: '对标',
    themeLabel: '配色主题',
    tzLabel: '时区',
    langLabel: '语言',
    skinLabel: '展陈皮肤',
    skins: {
      yggdrasil: '世界树',
      gallery: '陈列馆',
      vinyl: '唱片馆',
    },
    themes: {
      system: '跟随系统',
      light: '浅色',
      dark: '深色',
      scheduled: '定时',
    },
    tally: (all: number, pub: number, lts: number, planned: number) =>
      `当前共 ${all} 个模块：${pub} 个已发布（其中 ${lts} 个为长期支持 LTS），${planned} 个已完成设计待发版。另有 2 个不发布：仓库模板与串联九个库的综合示例。`,
    footer:
      '本页所有库均为 Apache-2.0 协议，发布在 mooncakes 的 moonbitstack/ 命名空间，源码托管于 github.com/moonbitstack。标注 LTS 的模块接口已定型，后续版本仅修复缺陷；标注「设计中」的模块已完成规范编写、暂未发版。',
    treeTitle: '世界树 · 全栈分层拓扑',
    treeCanopy: '枝冠 · L6–L8 框架、智能体与应用',
    treeTrunk: '窄腰主干 · L3–L5 协议、I/O 与表面层',
    treeRoots: '根系 · L1–L2 原子基元、格式与形式化安全',
    treeHint: '点击任意分层跳转目录，或进入交互式架构图谱。',
    archTitle: '交互式架构图谱',
    archLead: '基于离线静态快照驱动的零后端全栈依赖透视镜。',
    archAllLayers: '全部层级',
    archAllGroups: '全部领域',
    archSearch: '筛选模块…',
    archReset: '重置视图',
    archSelectHint: '点击或悬停任意节点，高亮上下游依赖锥。',
    archUpstream: '上游依赖',
    archDownstream: '下游消费',
    archContracts: '枢纽契约',
    archPatterns: '设计模式',
    archOpenDocs: '打开文档',
    archOpenRepo: '打开仓库',
    notFoundTitle: '未找到页面',
    notFoundBody: '该地址没有对应页面。',
    notFoundBack: '模块目录',
    notFoundSuffix: '收录了全部基础库。',
    groups: {
      web: { title: 'Web 服务', note: '服务器、框架与中间接口层。' },
      net: { title: '网络协议', note: '输入字节、输出事件的状态机与构建其上的网络服务。' },
      data: { title: '数据与存储', note: '统一接口、八个原生线上协议驱动、对象映射与向量库。' },
      systems: { title: '系统与智能体', note: '复制、发现、队列、遥测，以及智能体模型、记忆与协议。' },
      ui: { title: '界面表面', note: '两套工具箱：终端绘制与像素绘制。' },
      infer: { title: '模型推理', note: '模型运行引擎及直达 GPU 的底层库。' },
      learn: { title: '机器学习', note: '自动微分、深度学习、经典模型与数据处理。' },
      sci: { title: '科学计算', note: '数值计算、信号处理、优化与运动控制。' },
      game: { title: '游戏引擎', note: '可独立拆用的模块化引擎组件。' },
      format: { title: '格式编解码', note: '文本与二进制格式的解析与序列化。' },
      base: { title: '基础基元', note: '上层所有模块允许依赖的共同底座。' },
      start: { title: '起步参考', note: '不对外发布：一份仓库模板与一份综合示例。' },
    },
  },
} as const

export function getLang(): Lang {
  if (typeof document !== 'undefined') {
    const attr = document.documentElement.dataset.lang
    if (attr === 'zh' || attr === 'en') return attr
  }
  return 'en'
}

export function detectLang(): Lang {
  if (typeof navigator === 'undefined') return 'en'
  const first = (navigator.languages?.[0] ?? navigator.language ?? '').toLowerCase()
  if (first.startsWith('zh')) return 'zh'
  return 'en'
}

export function setLang(lang: Lang): void {
  if (typeof document === 'undefined') return
  document.documentElement.dataset.lang = lang
  document.documentElement.lang = lang
  try {
    sessionStorage.setItem(STORAGE_LANG, lang)
  } catch {}
  window.dispatchEvent(new CustomEvent('ms:lang', { detail: lang }))
}
