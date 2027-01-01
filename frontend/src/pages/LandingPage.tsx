import { useStore } from '../store'
import { cn, tierChipLabel } from '../lib'
import {
  Button,
  ButtonGroup,
  ChipGroup,
  Icon,
  IconButton,
  ListRow,
  Page,
  StackList,
} from '../components/ui'

function HeroArt() {
  return (
    <div className="hero-art" aria-label="产品界面预览：带来源引用的 AI 回答">
      <svg viewBox="0 0 420 420" width="420" height="420" role="img" aria-hidden="true">
        <defs>
          <radialGradient id="glowA" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="var(--md-sys-color-primary)" stopOpacity="0.34" />
            <stop offset="100%" stopColor="var(--md-sys-color-primary)" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="glowB" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="var(--md-sys-color-tertiary)" stopOpacity="0.24" />
            <stop offset="100%" stopColor="var(--md-sys-color-tertiary)" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="artBase" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--md-sys-color-surface-container)" />
            <stop offset="100%" stopColor="var(--md-sys-color-surface-container-lowest)" />
          </linearGradient>
          <linearGradient id="accentLine" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="var(--md-sys-color-primary)" stopOpacity="0.1" />
            <stop offset="50%" stopColor="var(--md-sys-color-primary)" stopOpacity="0.9" />
            <stop offset="100%" stopColor="var(--md-sys-color-tertiary)" stopOpacity="0.2" />
          </linearGradient>
        </defs>

        <rect x="0" y="0" width="420" height="420" rx="20" fill="url(#artBase)" />
        <circle cx="330" cy="82" r="150" fill="url(#glowA)" />
        <circle cx="70" cy="352" r="150" fill="url(#glowB)" />
        <g opacity="0.5" stroke="var(--md-sys-color-outline-variant)" strokeWidth="1" fill="none">
          <circle cx="330" cy="82" r="84" strokeDasharray="2 7" />
          <circle cx="330" cy="82" r="118" strokeDasharray="2 10" />
          <circle cx="70" cy="352" r="74" strokeDasharray="2 8" />
        </g>

        {/* 顶栏 */}
        <g transform="translate(28, 24)">
          <rect x="0" y="0" width="26" height="26" rx="9" fill="var(--md-sys-color-primary-container)" />
          <path d="M13 6.5l1.8 4.2 4.2 1.8-4.2 1.8L13 18.5l-1.8-4.2L7 12.5l4.2-1.8z" fill="var(--md-sys-color-on-primary-container)" />
          <text x="36" y="18" fontSize="12" fontWeight="700" fill="var(--md-sys-color-on-surface)" fontFamily="Roboto, sans-serif">EnterpriseMind AI</text>
          <rect x="292" y="1" width="72" height="24" rx="12" fill="var(--md-sys-color-surface-container-high)" />
          <circle cx="306" cy="13" r="3.5" fill="var(--md-sys-color-primary)" />
          <text x="315" y="17" fontSize="10.5" fontWeight="500" fill="var(--md-sys-color-on-surface-variant)" fontFamily="Roboto, sans-serif">RAG 在线</text>
        </g>

        {/* 问题行 */}
        <g transform="translate(28, 72)">
          <rect x="0" y="0" width="274" height="38" rx="19" fill="var(--md-sys-color-surface-container-high)" />
          <circle cx="21" cy="19" r="9" fill="var(--md-sys-color-primary-container)" />
          <circle cx="21" cy="17" r="3.2" fill="var(--md-sys-color-on-primary-container)" />
          <path d="M15.5 24.5c1.2-2.6 3.2-3.6 5.5-3.6s4.3 1 5.5 3.6" fill="var(--md-sys-color-on-primary-container)" />
          <text x="40" y="23" fontSize="12.5" fontWeight="500" fill="var(--md-sys-color-on-surface)" fontFamily="Roboto, 'Noto Sans SC', sans-serif">知识库支持哪些文档格式？</text>
        </g>

        {/* 回答卡 */}
        <g transform="translate(28, 126)">
          <rect x="0" y="0" width="364" height="150" rx="24" fill="var(--md-sys-color-surface-container-highest)" />
          <rect x="0.5" y="0.5" width="363" height="149" rx="23.5" fill="none" stroke="var(--md-sys-color-outline-variant)" strokeOpacity="0.55" />
          <rect x="20" y="18" width="142" height="26" rx="13" fill="var(--md-sys-color-primary-container)" />
          <circle cx="34" cy="31" r="4" fill="var(--md-sys-color-primary)" />
          <text x="44" y="35" fontSize="11" fontWeight="700" fill="var(--md-sys-color-on-primary-container)" fontFamily="Roboto, 'Noto Sans SC', sans-serif">AI 回答 · 置信度 76%</text>
          <rect x="286" y="18" width="58" height="26" rx="13" fill="var(--md-sys-color-surface-container)" />
          <text x="315" y="35" textAnchor="middle" fontSize="11" fontWeight="500" fill="var(--md-sys-color-on-surface-variant)" fontFamily="Roboto, sans-serif">91 ms</text>

          <text x="20" y="74" fontSize="13.5" fontWeight="500" fill="var(--md-sys-color-on-surface)" fontFamily="Roboto, 'Noto Sans SC', sans-serif">
            文档解析支持 PDF、DOCX、TXT
          </text>
          <text x="20" y="96" fontSize="13.5" fontWeight="500" fill="var(--md-sys-color-on-surface)" fontFamily="Roboto, 'Noto Sans SC', sans-serif">
            三种格式，并支持多租户隔离与 RAG 问答。
          </text>

          <g transform="translate(20, 112)">
            <rect x="0" y="0" width="200" height="26" rx="13" fill="var(--md-sys-color-secondary-container)" />
            <circle cx="14" cy="13" r="8" fill="var(--md-sys-color-primary)" />
            <text x="14" y="17" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--md-sys-color-on-primary)" fontFamily="Roboto, sans-serif">1</text>
            <text x="27" y="17" fontSize="10.5" fontWeight="500" fill="var(--md-sys-color-on-secondary-container)" fontFamily="Roboto, 'Noto Sans SC', sans-serif">产品手册.pdf</text>
            <circle cx="164" cy="13" r="8" fill="var(--md-sys-color-tertiary-container)" />
            <text x="164" y="17" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--md-sys-color-on-tertiary-container)" fontFamily="Roboto, sans-serif">2</text>
            <text x="177" y="17" fontSize="10.5" fontWeight="500" fill="var(--md-sys-color-on-secondary-container)" fontFamily="Roboto, 'Noto Sans SC', sans-serif">员工手册</text>
          </g>
        </g>

        {/* 引用连线 */}
        <path d="M96 276 C 96 300, 78 302, 78 322" fill="none" stroke="var(--md-sys-color-primary)" strokeWidth="1.6" strokeDasharray="3 5" opacity="0.9" />
        <path d="M236 276 C 236 300, 268 302, 268 322" fill="none" stroke="var(--md-sys-color-tertiary)" strokeWidth="1.6" strokeDasharray="3 5" opacity="0.9" />

        {/* 来源引用列表 */}
        <g transform="translate(28, 320)">
          <rect x="0" y="0" width="174" height="64" rx="18" fill="var(--md-sys-color-surface-container)" />
          <rect x="0.5" y="0.5" width="173" height="63" rx="17.5" fill="none" stroke="var(--md-sys-color-outline-variant)" strokeOpacity="0.6" />
          <rect x="14" y="17" width="30" height="30" rx="10" fill="var(--md-sys-color-primary-container)" />
          <path d="M23 26h12M23 31h12M23 36h8" stroke="var(--md-sys-color-on-primary-container)" strokeWidth="2" strokeLinecap="round" />
          <text x="53" y="28" fontSize="11.5" fontWeight="700" fill="var(--md-sys-color-on-surface)" fontFamily="Roboto, 'Noto Sans SC', sans-serif">产品手册.pdf</text>
          <text x="53" y="44" fontSize="9.5" fontWeight="500" fill="var(--md-sys-color-on-surface-variant)" fontFamily="Roboto, 'Noto Sans SC', sans-serif">文档 #2 · 相关度 96%</text>
        </g>
        <g transform="translate(218, 320)">
          <rect x="0" y="0" width="174" height="64" rx="18" fill="var(--md-sys-color-surface-container)" />
          <rect x="0.5" y="0.5" width="173" height="63" rx="17.5" fill="none" stroke="var(--md-sys-color-outline-variant)" strokeOpacity="0.6" />
          <rect x="14" y="17" width="30" height="30" rx="10" fill="var(--md-sys-color-tertiary-container)" />
          <path d="M23 26h12M23 31h12M23 36h8" stroke="var(--md-sys-color-on-tertiary-container)" strokeWidth="2" strokeLinecap="round" />
          <text x="53" y="28" fontSize="11.5" fontWeight="700" fill="var(--md-sys-color-on-surface)" fontFamily="Roboto, 'Noto Sans SC', sans-serif">员工手册 2026.pdf</text>
          <text x="53" y="44" fontSize="9.5" fontWeight="500" fill="var(--md-sys-color-on-surface-variant)" fontFamily="Roboto, 'Noto Sans SC', sans-serif">文档 #7 · 相关度 81%</text>
        </g>

        {/* 底部装饰线 */}
        <rect x="28" y="398" width="364" height="2" rx="1" fill="url(#accentLine)" />
      </svg>
    </div>
  )
}

export function LandingPage() {
  const { state, navigate, user } = useStore()

  const openAuth = (mode: 'login' | 'register') => {
    navigate(mode === 'login' ? '/login' : '/login', 'slide')
  }

  const enterWorkspace = () => {
    navigate(user ? '/app/home' : '/login', 'slide')
  }

  return (
    <>
      <Page
        title="EnterpriseMind AI"
        brand
        actions={<IconButton icon="login" label="登录 / 注册" size="appbar" onClick={() => openAuth('login')} />}
      >
        <div className="landing-wrap">
          <section className="hero-row" aria-label="价值主张">
            <div className="hero-copy">
              <span className="hero-kicker">
                <span className="hero-kicker-dot" />
                企业级 RAG 知识库与智能问答平台
              </span>
              <h1 className="display-hero">把企业知识变成可引用的答案</h1>
              <div className="hero-meta" aria-hidden="true">
                <span><Icon name="shield" size={18} /> 文档不落本平台</span>
                <span><Icon name="fact_check" size={18} /> 回答必带来源</span>
                <span><Icon name="bolt" size={18} /> 91ms 响应</span>
              </div>
            </div>
            <HeroArt />
          </section>

          <section className="landing-body" aria-label="产品介绍">
            <p className="landing-lede">知识库 + RAG 问答 + 数据源连接：文档不落本平台，每个回答带来源引用。</p>

            <ButtonGroup className="landing-actions">
              <Button variant="filled" icon="arrow_forward" iconPosition="trailing" onClick={enterWorkspace}>
                进入工作区
              </Button>
              <Button variant="outlined" onClick={() => navigate('/app/billing', 'slide')}>
                查看套餐
              </Button>
            </ButtonGroup>

            <div className="benefit-list">
              <StackList>
                <ListRow
                  icon="shield"
                  title="文档不落本平台"
                  subtitle="只保存数据源连接与向量索引，原文从你的服务器按需读取"
                />
                <ListRow
                  icon="fact_check"
                  title="回答必带来源引用"
                  subtitle="每条回答标注引用片段与置信度，可追溯、可反馈"
                />
                <ListRow
                  icon="group"
                  title="按组织隔离与权限"
                  subtitle="组织 / 角色 / 知识库成员三级权限，审计全记录"
                />
              </StackList>
            </div>

            <div className="landing-plans">
              <h2 className="section-heading sh-md">套餐</h2>
              <ChipGroup className="plan-chips">
                {state.tiers.map((tier) => (
                  <button
                    key={tier.id}
                    type="button"
                    className="chip-button"
                    aria-label={`查看${tier.name}套餐`}
                    onClick={() => navigate('/app/billing', 'slide')}
                  >
                    <span className={cn('chip', tier.id === state.currentTierId && 'is-selected')}>
                      {tier.id === state.currentTierId ? <Icon name="check" size={18} /> : null}
                      <span className="chip-label">{tierChipLabel(tier)}</span>
                    </span>
                  </button>
                ))}
              </ChipGroup>
            </div>

            <p className="landing-login">
              已有账号？
              <button type="button" className="text-link" onClick={() => openAuth('login')}>
                登录 / 注册
              </button>
            </p>
          </section>
        </div>
      </Page>
    </>
  )
}
