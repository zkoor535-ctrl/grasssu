import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import {
  AreaChart, Area, ResponsiveContainer, YAxis, Tooltip,
} from 'recharts'
import {
  Droplets, FlaskConical, Thermometer, MapPin, LineChart as LineChartIcon,
  Info, Send, X, MessageCircle, Sprout, ArrowLeft, Home as HomeIcon,
  Map as MapIcon, Cpu, Radio, BrainCircuit, Eye, Gauge, Leaf, Sun as SunIcon,
} from 'lucide-react'

/* ============================== Live data simulation ============================== */

const HISTORY_LEN = 22
const TICK_MS = 2400

const RANGES = {
  moisture: { min: 22, max: 64, start: 41 },
  salinity: { min: 1.1, max: 3.1, start: 1.9 },
  temperature: { min: 27, max: 38, start: 32 },
}

function clamp(v, min, max) { return Math.min(max, Math.max(min, v)) }

function randomWalk(value, min, max, step) {
  const next = value + (Math.random() - 0.5) * step
  return clamp(next, min, max)
}

function makeInitialHistory(start) {
  const arr = []
  let v = start
  for (let i = 0; i < HISTORY_LEN; i++) {
    v = randomWalk(v, -Infinity, Infinity, 0) // placeholder, replaced below
    arr.push(start)
  }
  return arr
}

function useLiveData() {
  const [moisture, setMoisture] = useState(RANGES.moisture.start)
  const [salinity, setSalinity] = useState(RANGES.salinity.start)
  const [temperature, setTemperature] = useState(RANGES.temperature.start)
  const [moistureHistory, setMoistureHistory] = useState(() => Array(HISTORY_LEN).fill(RANGES.moisture.start))
  const [salinityHistory, setSalinityHistory] = useState(() => Array(HISTORY_LEN).fill(RANGES.salinity.start))
  const [temperatureHistory, setTemperatureHistory] = useState(() => Array(HISTORY_LEN).fill(RANGES.temperature.start))

  useEffect(() => {
    const id = setInterval(() => {
      setMoisture(prev => {
        const next = randomWalk(prev, RANGES.moisture.min, RANGES.moisture.max, 6)
        setMoistureHistory(h => [...h.slice(1), next])
        return next
      })
      setSalinity(prev => {
        const next = randomWalk(prev, RANGES.salinity.min, RANGES.salinity.max, 0.22)
        setSalinityHistory(h => [...h.slice(1), next])
        return next
      })
      setTemperature(prev => {
        const next = randomWalk(prev, RANGES.temperature.min, RANGES.temperature.max, 0.9)
        setTemperatureHistory(h => [...h.slice(1), next])
        return next
      })
    }, TICK_MS)
    return () => clearInterval(id)
  }, [])

  return {
    moisture, salinity, temperature,
    moistureHistory, salinityHistory, temperatureHistory,
  }
}

/* ============================== Status logic ============================== */

function moistureStatus(v) {
  if (v < 28) return { label: 'تربة جافة', color: '#F0995A', key: 'dry' }
  if (v <= 58) return { label: 'رطوبة مثالية', color: '#9BE05B', key: 'ideal' }
  return { label: 'رطوبة مرتفعة', color: '#46C2D6', key: 'high' }
}

function salinityStatus(v) {
  if (v < 1.6) return { label: 'ملوحة منخفضة', color: '#46C2D6', key: 'low' }
  if (v <= 2.4) return { label: 'ملوحة معتدلة', color: '#9BE05B', key: 'ideal' }
  return { label: 'ملوحة مرتفعة', color: '#F0995A', key: 'high' }
}

function temperatureStatus(v) {
  if (v < 30) return { label: 'معتدلة', color: '#46C2D6', key: 'cool' }
  if (v <= 34) return { label: 'حرارة مثالية', color: '#9BE05B', key: 'ideal' }
  return { label: 'حارة جدًا', color: '#F0995A', key: 'hot' }
}

function scoreFromRange(value, min, idealMin, idealMax, max) {
  if (value >= idealMin && value <= idealMax) return 100
  if (value < idealMin) return clamp((100 * (value - min)) / (idealMin - min), 0, 100)
  return clamp((100 * (max - value)) / (max - idealMax), 0, 100)
}

function useHealthScore(moisture, salinity, temperature) {
  return useMemo(() => {
    const mScore = scoreFromRange(moisture, RANGES.moisture.min, 28, 58, RANGES.moisture.max)
    const sScore = scoreFromRange(salinity, RANGES.salinity.min, 1.6, 2.4, RANGES.salinity.max)
    const tScore = scoreFromRange(temperature, RANGES.temperature.min, 30, 34, RANGES.temperature.max)
    const overall = Math.round((mScore + sScore + tScore) / 3)
    let verdict, color
    if (overall >= 85) { verdict = 'ممتازة'; color = '#9BE05B' }
    else if (overall >= 65) { verdict = 'جيدة'; color = '#46C2D6' }
    else if (overall >= 40) { verdict = 'متوسطة'; color = '#F0995A' }
    else { verdict = 'تحتاج عناية'; color = '#e0615b' }
    return { overall, verdict, color, mScore: Math.round(mScore), sScore: Math.round(sScore), tScore: Math.round(tScore) }
  }, [moisture, salinity, temperature])
}

/* ============================== Small shared UI ============================== */

function RingGauge({ value, color, size = 108, strokeWidth = 10, label, sub }) {
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (clamp(value, 0, 100) / 100) * circumference
  return (
    <div className="ring-gauge" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle
          cx={size / 2} cy={size / 2} r={radius}
          fill="none" stroke="rgba(239,231,210,0.09)" strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2} cy={size / 2} r={radius}
          fill="none" stroke={color} strokeWidth={strokeWidth}
          strokeDasharray={circumference} strokeDashoffset={offset}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          className="ring-gauge__arc"
          style={{ filter: `drop-shadow(0 0 6px ${color}66)` }}
        />
      </svg>
      <div className="ring-gauge__center">
        <span className="ring-gauge__value">{label}</span>
        {sub && <span className="ring-gauge__sub">{sub}</span>}
      </div>
    </div>
  )
}

function StatusPill({ status }) {
  return (
    <span className="status-pill" style={{ '--pill-color': status.color }}>
      <span className="status-pill__dot" />
      {status.label}
    </span>
  )
}

function Sparkline({ data, color, unit }) {
  const chartData = data.map((v, i) => ({ i, v }))
  const gradId = `grad-${color.replace('#', '')}`
  return (
    <ResponsiveContainer width="100%" height={72}>
      <AreaChart data={chartData} margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.55} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        <YAxis hide domain={['dataMin - 2', 'dataMax + 2']} />
        <Tooltip
          contentStyle={{
            background: '#0F1F15', border: '1px solid rgba(155,224,91,0.25)',
            borderRadius: 10, fontFamily: 'IBM Plex Sans Arabic', fontSize: 12, direction: 'rtl',
          }}
          labelFormatter={() => ''}
          formatter={(v) => [`${v.toFixed(1)} ${unit}`, 'القراءة']}
        />
        <Area type="monotone" dataKey="v" stroke={color} strokeWidth={2.5} fill={`url(#${gradId})`} isAnimationActive={false} />
      </AreaChart>
    </ResponsiveContainer>
  )
}

/* ============================== Navigation ============================== */

const NAV_ITEMS = [
  { id: 'home', label: 'الرئيسية', icon: HomeIcon },
  { id: 'map', label: 'الخريطة', icon: MapIcon },
  { id: 'readings', label: 'القراءات', icon: LineChartIcon },
  { id: 'about', label: 'عن المشروع', icon: Info },
]

function NavBar({ page, setPage }) {
  return (
    <header className="nav">
      <div className="nav__inner">
        <div className="nav__logo" onClick={() => setPage('home')}>
          <span className="nav__logo-mark"><Sprout size={20} strokeWidth={2.4} /></span>
          <span className="nav__logo-text">غراس</span>
        </div>
        <nav className="nav__links">
          {NAV_ITEMS.map(item => (
            <button
              key={item.id}
              className={`nav__link ${page === item.id ? 'nav__link--active' : ''}`}
              onClick={() => setPage(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>
        <span className="nav__badge">
          <span className="nav__badge-dot" />
          وضع تجريبي
        </span>
      </div>
    </header>
  )
}

/* ============================== Soil scene (interactive SVG) ============================== */

function SoilScene({ moisture, salinity, temperature }) {
  const [hovered, setHovered] = useState(null)
  const sunSize = 26 + ((temperature - RANGES.temperature.min) / (RANGES.temperature.max - RANGES.temperature.min)) * 20
  const waterY = 300 - ((moisture - RANGES.moisture.min) / (RANGES.moisture.max - RANGES.moisture.min)) * 130
  const saltOpacity = 0.15 + ((salinity - RANGES.salinity.min) / (RANGES.salinity.max - RANGES.salinity.min)) * 0.75

  return (
    <div className="soil-scene">
      <svg viewBox="0 0 480 320" className="soil-scene__svg" role="img" aria-label="مشهد تفاعلي لمقطع التربة">
        <defs>
          <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#173224" />
            <stop offset="100%" stopColor="#0E1C13" />
          </linearGradient>
          <linearGradient id="soilGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1B3727" />
            <stop offset="55%" stopColor="#15291D" />
            <stop offset="100%" stopColor="#0B1710" />
          </linearGradient>
          <radialGradient id="sunGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#F0995A" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#F0995A" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="waterGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#46C2D6" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#46C2D6" stopOpacity="0.12" />
          </linearGradient>
        </defs>

        <rect x="0" y="0" width="480" height="150" fill="url(#skyGrad)" />
        <rect x="0" y="150" width="480" height="170" fill="url(#soilGrad)" />
        <line x1="0" y1="150" x2="480" y2="150" stroke="#9BE05B" strokeOpacity="0.25" strokeWidth="1.5" />

        {/* Sun */}
        <g
          className="soil-scene__hotspot"
          onMouseEnter={() => setHovered('sun')}
          onMouseLeave={() => setHovered(null)}
        >
          <circle cx="390" cy="62" r={sunSize + 30} fill="url(#sunGlow)" opacity="0.7" />
          <circle cx="390" cy="62" r={sunSize} fill="#F0995A" opacity="0.92" />
        </g>

        {/* Water table */}
        <g
          className="soil-scene__hotspot"
          onMouseEnter={() => setHovered('water')}
          onMouseLeave={() => setHovered(null)}
        >
          <rect x="16" y={waterY} width="448" height={300 - waterY} fill="url(#waterGrad)" rx="4" />
          <line x1="16" y1={waterY} x2="464" y2={waterY} stroke="#46C2D6" strokeOpacity="0.6" strokeWidth="1.5" strokeDasharray="5 4" />
        </g>

        {/* Salt crystals */}
        <g
          className="soil-scene__hotspot"
          onMouseEnter={() => setHovered('salt')}
          onMouseLeave={() => setHovered(null)}
          opacity={saltOpacity}
        >
          {[[80, 185], [130, 210], [175, 178], [230, 205], [300, 190], [350, 215], [400, 180]].map(([x, y], i) => (
            <rect key={i} x={x} y={y} width="7" height="7" fill="#B49BE0" transform={`rotate(45 ${x} ${y})`} />
          ))}
        </g>

        {/* Sensor probe */}
        <g>
          <rect x="234" y="150" width="4" height="60" fill="#7C9A83" />
          <rect x="222" y="130" width="28" height="22" rx="4" fill="#15291D" stroke="#9BE05B" strokeOpacity="0.5" strokeWidth="1.5" />
          <circle cx="236" cy="141" r="3.5" fill="#9BE05B" className="soil-scene__led" />
        </g>

        {/* Plant */}
        <g className="soil-scene__plant" style={{ transformOrigin: '150px 150px' }}>
          <path d="M150 150 C 148 120, 152 95, 150 70" stroke="#3FA34D" strokeWidth="4" fill="none" strokeLinecap="round" />
          <path d="M150 118 C 130 108, 112 112, 100 96" stroke="#9BE05B" strokeWidth="9" fill="none" strokeLinecap="round" />
          <path d="M150 98 C 170 88, 186 92, 198 76" stroke="#9BE05B" strokeWidth="9" fill="none" strokeLinecap="round" />
          <path d="M150 78 C 138 62, 140 46, 130 32" stroke="#3FA34D" strokeWidth="7" fill="none" strokeLinecap="round" />
        </g>
      </svg>

      {hovered === 'sun' && (
        <div className="soil-scene__badge" style={{ top: '10%', left: '68%' }}>
          <SunIcon size={13} /> {temperature.toFixed(1)}°C
        </div>
      )}
      {hovered === 'water' && (
        <div className="soil-scene__badge" style={{ top: `${(waterY / 320) * 100}%`, left: '8%' }}>
          <Droplets size={13} /> {moisture.toFixed(1)}%
        </div>
      )}
      {hovered === 'salt' && (
        <div className="soil-scene__badge" style={{ top: '58%', left: '48%' }}>
          <FlaskConical size={13} /> {salinity.toFixed(2)} dS/m
        </div>
      )}
      <p className="soil-scene__hint">مرّر على العناصر</p>
    </div>
  )
}

/* ============================== Health score card ============================== */

function HealthScoreCard({ moisture, salinity, temperature }) {
  const { overall, verdict, color, mScore, sScore, tScore } = useHealthScore(moisture, salinity, temperature)
  return (
    <div className="panel health-card">
      <div className="health-card__top">
        <RingGauge value={overall} color={color} size={132} strokeWidth={11} label={overall} sub="/ 100" />
        <div>
          <p className="eyebrow">مؤشر صحة التربة</p>
          <h3 className="health-card__verdict" style={{ color }}>{verdict}</h3>
          <p className="health-card__desc">مبني على القراءات الحية الثلاث: الرطوبة، الملوحة، والحرارة.</p>
        </div>
      </div>
      <div className="health-card__factors">
        <FactorBar label="الرطوبة" value={mScore} color="#46C2D6" />
        <FactorBar label="الملوحة" value={sScore} color="#B49BE0" />
        <FactorBar label="الحرارة" value={tScore} color="#F0995A" />
      </div>
    </div>
  )
}

function FactorBar({ label, value, color }) {
  return (
    <div className="factor-bar">
      <div className="factor-bar__label">
        <span>{label}</span>
        <span>{value}%</span>
      </div>
      <div className="factor-bar__track">
        <div className="factor-bar__fill" style={{ width: `${value}%`, background: color }} />
      </div>
    </div>
  )
}

/* ============================== Season crop explorer ============================== */

const SEASONS = {
  winter: {
    label: 'الشتاء', months: 'ديسمبر – فبراير',
    crops: ['طماطم', 'خيار', 'جزر', 'بصل', 'خس', 'فجل', 'بازلاء'],
    tip: 'أفضل موسم زراعي في صحار — درجات الحرارة المعتدلة تقلل الحاجة للري وتحد من الإجهاد الملحي.',
  },
  spring: {
    label: 'الربيع', months: 'مارس – مايو',
    crops: ['باذنجان', 'فاصوليا', 'بطيخ', 'شمام', 'ذرة', 'فلفل'],
    tip: 'راقب الرطوبة عن كثب مع ارتفاع الحرارة التدريجي، وابدأ التغطية العضوية لتقليل التبخر.',
  },
  summer: {
    label: 'الصيف', months: 'يونيو – أغسطس',
    crops: ['بامية', 'لوبيا', 'ذرة رفيعة', 'نخيل (تمور)', 'حناء'],
    tip: 'الحرارة الشديدة ترفع الملوحة السطحية — الري الليلي والتغطية يحافظان على استقرار المستشعرات.',
  },
  autumn: {
    label: 'الخريف', months: 'سبتمبر – نوفمبر',
    crops: ['طماطم', 'فلفل', 'سبانخ', 'جرجير', 'بصل أخضر'],
    tip: 'موسم انتقالي مثالي لإعادة ضبط جدول الري بناءً على بيانات الصيف المسجلة.',
  },
}

function CropExplorer() {
  const [season, setSeason] = useState('winter')
  const data = SEASONS[season]
  return (
    <div className="panel crop-explorer">
      <p className="eyebrow">استكشاف المحاصيل</p>
      <h3 className="section-title">وش أزرع في صحار؟</h3>
      <div className="crop-explorer__tabs">
        {Object.entries(SEASONS).map(([key, s]) => (
          <button
            key={key}
            className={`crop-tab ${season === key ? 'crop-tab--active' : ''}`}
            onClick={() => setSeason(key)}
          >
            {s.label}
          </button>
        ))}
      </div>
      <p className="crop-explorer__months">{data.months}</p>
      <div className="crop-explorer__chips">
        {data.crops.map((crop, i) => (
          <span key={crop} className="crop-chip" style={{ animationDelay: `${i * 60}ms` }}>{crop}</span>
        ))}
      </div>
      <p className="crop-explorer__tip"><Leaf size={15} /> {data.tip}</p>
    </div>
  )
}

/* ============================== Home page ============================== */

function FeatureCard({ icon: Icon, color, title, desc, onClick }) {
  return (
    <button className="feature-card" onClick={onClick} style={{ '--fc-color': color }}>
      <span className="feature-card__icon"><Icon size={22} /></span>
      <div className="feature-card__body">
        <h4>{title}</h4>
        <p>{desc}</p>
      </div>
      <ArrowLeft size={18} className="feature-card__arrow" />
    </button>
  )
}

function HomePage({ data, setPage }) {
  return (
    <div className="page">
      <section className="hero">
        <div className="hero__text">
          <p className="eyebrow">مشروع طلابي · جامعة صحار</p>
          <h1 className="hero__title">
            نزرع البيانات ونحصد <span className="grad-text">أرضاً أذكى</span>
          </h1>
          <p className="hero__desc">
            غراس نظام مراقبة زراعية ذكي يعتمد على مستشعرات Arduino لقياس رطوبة التربة وملوحتها وحرارتها لحظيًا،
            في مزرعة تجريبية بمدينة صحار، عُمان — لمساعدة المزارعين على اتخاذ قرارات ري وزراعة أدق.
          </p>
          <div className="hero__cta">
            <button className="btn btn--primary" onClick={() => setPage('readings')}>عرض القراءات الحية</button>
            <button className="btn btn--ghost" onClick={() => setPage('map')}>موقع المستشعر</button>
          </div>
        </div>
        <SoilScene {...data} />
      </section>

      <section className="grid-2">
        <HealthScoreCard {...data} />
        <CropExplorer />
      </section>

      <section className="feature-grid">
        <FeatureCard icon={Droplets} color="#46C2D6" title="رطوبة التربة" desc="تتبّع مستوى الرطوبة لحظة بلحظة وتنبيهات الجفاف." onClick={() => setPage('readings')} />
        <FeatureCard icon={FlaskConical} color="#B49BE0" title="ملوحة التربة" desc="قياس التوصيل الكهربائي لحماية المحاصيل من الإجهاد الملحي." onClick={() => setPage('readings')} />
        <FeatureCard icon={MapPin} color="#9BE05B" title="موقع المستشعر" desc="شاهد موضع الحقل التجريبي ونطاق الاستشعار في صحار." onClick={() => setPage('map')} />
      </section>
    </div>
  )
}

/* ============================== Map page ============================== */

function MapPage({ data }) {
  return (
    <div className="page">
      <p className="eyebrow">الخريطة</p>
      <h2 className="section-title">موقع الحقل التجريبي — صحار</h2>
      <div className="map-wrap panel">
        <svg viewBox="0 0 800 500" className="map-svg" role="img" aria-label="خريطة تخطيطية لصحار وموقع المستشعر">
          <defs>
            <linearGradient id="seaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0E2A33" />
              <stop offset="100%" stopColor="#123722" />
            </linearGradient>
            <linearGradient id="landGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#15291D" />
              <stop offset="100%" stopColor="#0E1C13" />
            </linearGradient>
          </defs>

          <rect x="0" y="0" width="800" height="500" fill="url(#landGrad)" />
          <rect x="0" y="0" width="800" height="110" fill="url(#seaGrad)" />
          {[0, 1, 2, 3].map(i => (
            <path key={i} d={`M ${-50 + i * 40} ${30 + i * 18} Q 200 ${10 + i * 18} 450 ${30 + i * 18} T 900 ${30 + i * 18}`}
              stroke="#3FA34D" strokeOpacity="0.35" strokeWidth="1.4" fill="none" className="map-wave" style={{ animationDelay: `${i * 0.6}s` }} />
          ))}
          <text x="600" y="55" fill="#A9C7AE" fontSize="15" fontFamily="Reem Kufi" textAnchor="middle">خليج عُمان</text>

          {/* roads */}
          <path d="M 40 250 H 760" stroke="#3FA34D" strokeOpacity="0.25" strokeWidth="6" />
          <path d="M 220 110 V 480" stroke="#3FA34D" strokeOpacity="0.2" strokeWidth="5" />
          <path d="M 560 110 V 480" stroke="#3FA34D" strokeOpacity="0.2" strokeWidth="5" />

          {/* field plots */}
          {[
            [60, 140, 130, 90], [270, 140, 150, 90], [600, 140, 150, 90],
            [60, 300, 130, 90], [600, 300, 150, 90],
          ].map(([x, y, w, h], i) => (
            <g key={i}>
              <rect x={x} y={y} width={w} height={h} rx="6" fill="#1B3727" stroke="#9BE05B" strokeOpacity="0.15" />
              {Array.from({ length: Math.floor(w / 18) }).map((_, r) => (
                <line key={r} x1={x + 10 + r * 18} y1={y + 8} x2={x + 10 + r * 18} y2={y + h - 8} stroke="#3FA34D" strokeOpacity="0.4" strokeWidth="2" />
              ))}
            </g>
          ))}

          {/* palm trees */}
          {[[95, 128], [310, 128], [650, 128], [95, 288], [660, 400]].map(([x, y], i) => (
            <g key={i} transform={`translate(${x} ${y})`}>
              <rect x="-1.5" y="0" width="3" height="14" fill="#7C9A83" />
              <path d="M0 0 C -10 -6 -14 -2 -14 -2 M0 0 C 10 -6 14 -2 14 -2 M0 0 C -8 -10 -4 -14 -4 -14 M0 0 C 8 -10 4 -14 4 -14 M0 0 C 0 -12 0 -14 0 -14"
                stroke="#3FA34D" strokeWidth="2" fill="none" strokeLinecap="round" />
            </g>
          ))}

          {/* active field with sensor */}
          <g>
            <rect x="330" y="290" width="170" height="110" rx="8" fill="#1B3727" stroke="#9BE05B" strokeOpacity="0.55" strokeWidth="2" />
            {Array.from({ length: 8 }).map((_, r) => (
              <line key={r} x1={342 + r * 20} y1={300} x2={342 + r * 20} y2={390} stroke="#3FA34D" strokeOpacity="0.5" strokeWidth="2.5" />
            ))}
            {/* ripples */}
            {[0, 1, 2].map(i => (
              <circle key={i} cx="415" cy="345" r="14" fill="none" stroke="#9BE05B" strokeWidth="2"
                className="map-ripple" style={{ animationDelay: `${i * 1.3}s` }} />
            ))}
            {/* static pin */}
            <g transform="translate(415 345)">
              <path d="M0 -22 C 9 -22 16 -15 16 -6 C 16 6 0 22 0 22 C 0 22 -16 6 -16 -6 C -16 -15 -9 -22 0 -22 Z" fill="#9BE05B" stroke="#0E1C13" strokeWidth="1.5" />
              <circle cx="0" cy="-6" r="5.5" fill="#0E1C13" />
            </g>
            <text x="415" y="418" fill="#EFE7D2" fontSize="13" fontFamily="IBM Plex Sans Arabic" textAnchor="middle">مستشعر غراس · 01</text>
          </g>
        </svg>

        <div className="map-overlay">
          <p className="map-overlay__title">القراءات الحية</p>
          <div className="map-overlay__row"><Droplets size={15} color="#46C2D6" /> رطوبة <b>{data.moisture.toFixed(1)}%</b></div>
          <div className="map-overlay__row"><FlaskConical size={15} color="#B49BE0" /> ملوحة <b>{data.salinity.toFixed(2)} dS/m</b></div>
          <div className="map-overlay__row"><Thermometer size={15} color="#F0995A" /> حرارة <b>{data.temperature.toFixed(1)}°C</b></div>
        </div>

        <div className="map-coords">24.3643° N, 56.7468° E · صحار، عُمان</div>
      </div>
    </div>
  )
}

/* ============================== Readings page ============================== */

function SensorCard({ icon: Icon, name, unit, value, status, history, color }) {
  return (
    <div className="panel sensor-card" style={{ '--sc-color': color }}>
      <div className="sensor-card__head">
        <span className="sensor-card__icon"><Icon size={20} /></span>
        <div>
          <h4>{name}</h4>
          <p>{unit}</p>
        </div>
      </div>
      <div className="sensor-card__gauge">
        <RingGauge value={status.pct} color={color} size={104} strokeWidth={9} label={value.toFixed(unit === '°C' ? 1 : 2)} sub={unit} />
        <StatusPill status={status} />
      </div>
      <Sparkline data={history} color={color} unit={unit} />
    </div>
  )
}

function ReadingsPage({ data }) {
  const mStatus = moistureStatus(data.moisture)
  const sStatus = salinityStatus(data.salinity)
  const tStatus = temperatureStatus(data.temperature)
  mStatus.pct = ((data.moisture - RANGES.moisture.min) / (RANGES.moisture.max - RANGES.moisture.min)) * 100
  sStatus.pct = ((data.salinity - RANGES.salinity.min) / (RANGES.salinity.max - RANGES.salinity.min)) * 100
  tStatus.pct = ((data.temperature - RANGES.temperature.min) / (RANGES.temperature.max - RANGES.temperature.min)) * 100

  return (
    <div className="page">
      <p className="eyebrow">القراءات</p>
      <h2 className="section-title">بيانات المستشعرات الحية</h2>
      <div className="readings-grid">
        <SensorCard icon={Droplets} name="رطوبة التربة" unit="%" value={data.moisture} status={mStatus} history={data.moistureHistory} color="#46C2D6" />
        <SensorCard icon={FlaskConical} name="ملوحة التربة" unit="dS/m" value={data.salinity} status={sStatus} history={data.salinityHistory} color="#B49BE0" />
        <SensorCard icon={Thermometer} name="حرارة التربة" unit="°C" value={data.temperature} status={tStatus} history={data.temperatureHistory} color="#F0995A" />
      </div>
      <p className="readings-note"><Info size={14} /> البيانات الحالية محاكاة (Simulated) لأغراض العرض التجريبي، وسيتم استبدالها بقراءات حية من مستشعرات Arduino الفعلية.</p>
    </div>
  )
}

/* ============================== About page ============================== */

const STEPS = [
  { n: '١', icon: Radio, title: 'الاستشعار', desc: 'مستشعرات Arduino تقيس الرطوبة والملوحة والحرارة في التربة كل لحظة.' },
  { n: '٢', icon: Cpu, title: 'المعالجة', desc: 'البيانات الخام تُعالج وتُنظّف لتحويلها إلى قراءات دقيقة وقابلة للفهم.' },
  { n: '٣', icon: Eye, title: 'التصوّر', desc: 'عرض القراءات في لوحات ورسوم بيانية حية وسهلة القراءة.' },
  { n: '٤', icon: BrainCircuit, title: 'القرار', desc: 'توصيات ذكية للري والزراعة بناءً على تحليل البيانات المُجمّعة.' },
]

function AboutPage() {
  return (
    <div className="page">
      <p className="eyebrow">عن المشروع</p>
      <h2 className="section-title">من التربة إلى القرار</h2>

      <div className="steps-grid">
        {STEPS.map(step => (
          <div key={step.n} className="panel step-card">
            <span className="step-card__num">{step.n}</span>
            <span className="step-card__icon"><step.icon size={22} /></span>
            <h4>{step.title}</h4>
            <p>{step.desc}</p>
          </div>
        ))}
      </div>

      <div className="panel spec-card">
        <p className="eyebrow">المواصفات التقنية</p>
        <h3 className="section-title" style={{ marginBottom: 18 }}>عن العتاد والفريق</h3>
        <div className="spec-grid">
          <SpecRow label="المتحكم" value="Arduino" />
          <SpecRow label="مستشعر الرطوبة" value="Capacitive Soil Moisture Sensor" />
          <SpecRow label="مستشعر الملوحة" value="EC Salinity Sensor" />
          <SpecRow label="مستشعر الحرارة" value="DS18B20" />
          <SpecRow label="الموقع" value="صحار، سلطنة عُمان" />
          <SpecRow label="الفريق" value="طلاب جامعة صحار" />
        </div>
      </div>
    </div>
  )
}

function SpecRow({ label, value }) {
  return (
    <div className="spec-row">
      <span className="spec-row__label">{label}</span>
      <span className="spec-row__value">{value}</span>
    </div>
  )
}

/* ============================== Robot / chatbot ============================== */

function RobotFace({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" className="robot-face">
      <path d="M18 8 C18 4 21 2 24 6 M30 8 C30 4 27 2 24 6" stroke="#9BE05B" strokeWidth="2" fill="none" strokeLinecap="round" />
      <circle cx="24" cy="5" r="2.2" fill="#9BE05B" />
      <rect x="6" y="10" width="36" height="30" rx="12" fill="none" stroke="#9BE05B" strokeWidth="2.4" />
      <rect x="1" y="19" width="5" height="10" rx="2.5" fill="none" stroke="#9BE05B" strokeWidth="2" />
      <rect x="42" y="19" width="5" height="10" rx="2.5" fill="none" stroke="#9BE05B" strokeWidth="2" />
      <rect x="11" y="15" width="26" height="20" rx="8" fill="#0B1710" />
      <g className="robot-face__eyes">
        <rect x="16" y="22" width="6" height="6" rx="2" fill="#9BE05B" />
        <rect x="26" y="22" width="6" height="6" rx="2" fill="#9BE05B" />
      </g>
      <path d="M18 30 Q24 34 30 30" stroke="#3FA34D" strokeWidth="2.2" fill="none" strokeLinecap="round" />
    </svg>
  )
}

const SUGGESTED_QUESTIONS = [
  'وش أفضل محصول للصيف في صحار؟',
  'وين أقدر أشتري الفحم الحيوي؟',
  'ليش الرطوبة منخفضة الحين؟',
  'وش معنى ارتفاع الملوحة؟',
]

function buildSystemPrompt(data) {
  return `أنت "غراس"، مساعد زراعي ذكي مدمج في نظام مراقبة زراعية يعتمد على مستشعرات Arduino في مزرعة تجريبية بمدينة صحار، سلطنة عُمان. المشروع من إعداد طلاب جامعة صحار.

القراءات الحية الحالية من المستشعرات:
- رطوبة التربة: ${data.moisture.toFixed(1)}٪ (${moistureStatus(data.moisture).label})
- ملوحة التربة: ${data.salinity.toFixed(2)} dS/m (${salinityStatus(data.salinity).label})
- حرارة التربة: ${data.temperature.toFixed(1)}°C (${temperatureStatus(data.temperature).label})

مهامك:
1. تفسير قراءات المستشعرات الحالية للمستخدم بلغة بسيطة وودودة عند سؤاله عنها.
2. اقتراح محاصيل مناسبة لمناخ صحار الساحلي الحار (شتاء معتدل، صيف حار ورطب) حسب الموسم.
3. عند سؤالك عن شراء الأسمدة أو الفحم الحيوي (Biochar)، اقترح أنواع الأماكن المناسبة (مشاتل زراعية، جمعيات فلاحية أو تعاونيات زراعية، محلات مستلزمات الزراعة) دون اختلاق أسماء متاجر محددة غير حقيقية.
4. أجب دائمًا باللغة العربية بأسلوب ودود ومختصر ومباشر، وتجنّب الإطالة غير الضرورية.`
}

function ChatBot({ data }) {
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const scrollRef = useRef(null)

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages, loading, open])

  const sendMessage = useCallback(async (text) => {
    const content = text.trim()
    if (!content || loading) return
    setError(null)
    const nextMessages = [...messages, { role: 'user', content }]
    setMessages(nextMessages)
    setInput('')
    setLoading(true)

    try {
      const apiKey = import.meta.env.VITE_ANTHROPIC_API_KEY
      if (!apiKey) throw new Error('missing-key')

      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true',
        },
        body: JSON.stringify({
          model: 'claude-sonnet-4-6',
          max_tokens: 1000,
          system: buildSystemPrompt(data),
          messages: nextMessages.map(m => ({ role: m.role, content: m.content })),
        }),
      })

      if (!res.ok) throw new Error(`http-${res.status}`)
      const json = await res.json()
      const reply = json?.content?.find(b => b.type === 'text')?.text || 'عذرًا، لم أتمكن من صياغة رد الآن.'
      setMessages(m => [...m, { role: 'assistant', content: reply }])
    } catch (err) {
      setError(
        err?.message === 'missing-key'
          ? 'لم يتم إعداد مفتاح API الخاص بـ Claude. الرجاء إضافة VITE_ANTHROPIC_API_KEY في ملف .env.'
          : 'حدث خطأ أثناء الاتصال بالمساعد. الرجاء المحاولة مرة أخرى.'
      )
    } finally {
      setLoading(false)
    }
  }, [messages, loading, data])

  return (
    <>
      <button className="chat-fab" onClick={() => setOpen(o => !o)} aria-label="فتح المحادثة مع غراس">
        <RobotFace size={30} />
      </button>

      {open && (
        <div className="chat-panel">
          <div className="chat-panel__header">
            <span className="chat-panel__avatar"><RobotFace size={26} /></span>
            <div>
              <h4>غراس</h4>
              <p><span className="chat-panel__status-dot" /> متصل · مساعد زراعي</p>
            </div>
            <button className="chat-panel__close" onClick={() => setOpen(false)}><X size={18} /></button>
          </div>

          <div className="chat-panel__body" ref={scrollRef}>
            {messages.length === 0 && (
              <div className="chat-empty">
                <p>مرحبًا! أنا غراس، اسألني عن قراءات مستشعراتك أو نصائح زراعية لصحار.</p>
                <div className="chat-chips">
                  {SUGGESTED_QUESTIONS.map(q => (
                    <button key={q} className="chat-chip" onClick={() => sendMessage(q)}>{q}</button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((m, i) => (
              <div key={i} className={`chat-bubble chat-bubble--${m.role}`}>
                {m.content}
              </div>
            ))}
            {loading && (
              <div className="chat-bubble chat-bubble--assistant chat-typing">
                <span /><span /><span />
              </div>
            )}
            {error && <div className="chat-error">{error}</div>}
          </div>

          <form
            className="chat-panel__input"
            onSubmit={(e) => { e.preventDefault(); sendMessage(input) }}
          >
            <input
              type="text"
              value={input}
              onChange={e => setInput(e.target.value)}
              placeholder="اكتب رسالتك..."
            />
            <button type="submit" disabled={loading || !input.trim()} aria-label="إرسال">
              <Send size={17} />
            </button>
          </form>
        </div>
      )}
    </>
  )
}

/* ============================== App root ============================== */

export default function App() {
  const [page, setPage] = useState('home')
  const data = useLiveData()

  return (
    <>
      <Style />
      <NavBar page={page} setPage={setPage} />
      <main className="main">
        {page === 'home' && <HomePage data={data} setPage={setPage} />}
        {page === 'map' && <MapPage data={data} />}
        {page === 'readings' && <ReadingsPage data={data} />}
        {page === 'about' && <AboutPage />}
      </main>
      <ChatBot data={data} />
    </>
  )
}

/* ============================== Styles ============================== */

function Style() {
  return (
    <style>{`
      :root {
        --soil: #0E1C13;
        --soil2: #11231A;
        --panel1: #15291D;
        --panel2: #1B3727;
        --lime: #9BE05B;
        --green2: #3FA34D;
        --moisture: #46C2D6;
        --salinity: #B49BE0;
        --temperature: #F0995A;
        --sand: #EFE7D2;
        --muted: #A9C7AE;
        --muted2: #7C9A83;
        --radius-lg: 24px;
        --radius-md: 18px;
        --radius-sm: 13px;
        --border-lime: rgba(155,224,91,0.16);
      }

      * { box-sizing: border-box; }
      html, body, #root { height: 100%; }
      body {
        margin: 0;
        background: radial-gradient(120% 100% at 15% -10%, #17301F 0%, var(--soil) 45%, #0A140D 100%);
        color: var(--sand);
        font-family: 'IBM Plex Sans Arabic', sans-serif;
        direction: rtl;
        min-height: 100vh;
        overflow-x: hidden;
      }

      h1, h2, h3, h4, .grad-text, .nav__logo-text {
        font-family: 'Reem Kufi', sans-serif;
        font-weight: 600;
        margin: 0;
      }

      p { line-height: 1.7; color: var(--muted); }

      .eyebrow {
        font-size: 13px;
        color: var(--lime);
        letter-spacing: 0.02em;
        margin: 0 0 8px;
        font-weight: 500;
      }

      .section-title {
        font-size: 26px;
        margin-bottom: 22px;
        color: var(--sand);
      }

      .grad-text {
        background: linear-gradient(90deg, var(--lime), #d4f5a8);
        -webkit-background-clip: text;
        background-clip: text;
        color: transparent;
      }

      .panel {
        background: linear-gradient(165deg, var(--panel2), var(--panel1) 60%);
        border: 1px solid var(--border-lime);
        border-radius: var(--radius-md);
        padding: 26px;
        box-shadow: 0 20px 40px -24px rgba(0,0,0,0.6);
      }

      .btn {
        font-family: 'IBM Plex Sans Arabic', sans-serif;
        font-size: 15px;
        font-weight: 600;
        padding: 13px 26px;
        border-radius: 999px;
        border: 1px solid transparent;
        cursor: pointer;
        transition: transform 0.15s ease, box-shadow 0.15s ease, background 0.2s ease;
      }
      .btn:active { transform: scale(0.97); }
      .btn--primary {
        background: linear-gradient(135deg, var(--lime), #7bc746);
        color: #0E1C13;
        box-shadow: 0 8px 24px -8px rgba(155,224,91,0.55);
      }
      .btn--primary:hover { box-shadow: 0 10px 30px -6px rgba(155,224,91,0.7); }
      .btn--ghost {
        background: rgba(155,224,91,0.06);
        border-color: var(--border-lime);
        color: var(--sand);
      }
      .btn--ghost:hover { background: rgba(155,224,91,0.12); }

      /* ---------- Nav ---------- */
      .nav {
        position: sticky;
        top: 0;
        z-index: 40;
        backdrop-filter: blur(14px);
        background: rgba(14,28,19,0.72);
        border-bottom: 1px solid var(--border-lime);
      }
      .nav__inner {
        max-width: 1180px;
        margin: 0 auto;
        padding: 14px 24px;
        display: flex;
        align-items: center;
        gap: 20px;
        justify-content: space-between;
      }
      .nav__logo {
        display: flex;
        align-items: center;
        gap: 8px;
        cursor: pointer;
      }
      .nav__logo-mark {
        display: grid;
        place-items: center;
        width: 34px;
        height: 34px;
        border-radius: 10px;
        background: rgba(155,224,91,0.12);
        border: 1px solid var(--border-lime);
        color: var(--lime);
      }
      .nav__logo-text { font-size: 20px; color: var(--sand); }
      .nav__links {
        display: flex;
        gap: 6px;
        background: rgba(255,255,255,0.03);
        padding: 5px;
        border-radius: 999px;
        border: 1px solid var(--border-lime);
      }
      .nav__link {
        font-family: 'IBM Plex Sans Arabic', sans-serif;
        background: transparent;
        border: none;
        color: var(--muted);
        font-size: 14px;
        padding: 9px 18px;
        border-radius: 999px;
        cursor: pointer;
        transition: background 0.2s, color 0.2s;
      }
      .nav__link:hover { color: var(--sand); }
      .nav__link--active {
        background: rgba(155,224,91,0.16);
        color: var(--lime);
      }
      .nav__badge {
        display: flex;
        align-items: center;
        gap: 7px;
        font-size: 12.5px;
        color: #f2c078;
        background: rgba(240,153,90,0.12);
        border: 1px solid rgba(240,153,90,0.3);
        padding: 7px 13px;
        border-radius: 999px;
        white-space: nowrap;
      }
      .nav__badge-dot {
        width: 7px; height: 7px; border-radius: 50%;
        background: #f2c078;
        animation: pulse 1.8s ease-in-out infinite;
      }

      @media (max-width: 860px) {
        .nav__links { display: none; }
        .nav__badge span:not(.nav__badge-dot) { display: none; }
      }

      /* ---------- Layout ---------- */
      .main { max-width: 1180px; margin: 0 auto; padding: 36px 24px 100px; }
      .page { display: flex; flex-direction: column; gap: 40px; }
      .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 22px; }
      @media (max-width: 860px) { .grid-2 { grid-template-columns: 1fr; } }

      /* ---------- Hero ---------- */
      .hero {
        display: grid;
        grid-template-columns: 1.1fr 1fr;
        gap: 40px;
        align-items: center;
      }
      @media (max-width: 900px) { .hero { grid-template-columns: 1fr; } }
      .hero__title {
        font-size: clamp(32px, 5vw, 50px);
        line-height: 1.25;
        margin: 6px 0 18px;
      }
      .hero__desc { font-size: 16px; max-width: 52ch; }
      .hero__cta { display: flex; gap: 12px; margin-top: 26px; flex-wrap: wrap; }

      /* ---------- Soil scene ---------- */
      .soil-scene { position: relative; }
      .soil-scene__svg {
        width: 100%; height: auto;
        border-radius: var(--radius-md);
        border: 1px solid var(--border-lime);
        background: var(--soil2);
      }
      .soil-scene__hotspot { cursor: pointer; }
      .soil-scene__hotspot circle, .soil-scene__hotspot rect { transition: opacity 0.2s; }
      .soil-scene__hotspot:hover { opacity: 0.85; }
      .soil-scene__led { animation: blink-led 2s ease-in-out infinite; }
      .soil-scene__plant path { animation: sway 4.5s ease-in-out infinite; transform-origin: 150px 150px; }
      .soil-scene__hint {
        text-align: center; font-size: 12.5px; color: var(--muted2); margin-top: 8px;
      }
      .soil-scene__badge {
        position: absolute;
        transform: translate(-50%, -50%);
        background: linear-gradient(165deg, #16291D, #0B1710);
        border: 1px solid var(--border-lime);
        color: var(--sand);
        padding: 6px 12px;
        border-radius: 999px;
        font-size: 12.5px;
        display: flex; align-items: center; gap: 6px;
        box-shadow: 0 8px 20px -6px rgba(0,0,0,0.6);
        pointer-events: none;
        z-index: 5;
      }

      @keyframes sway {
        0%, 100% { transform: rotate(0deg); }
        50% { transform: rotate(2.5deg); }
      }
      @keyframes blink-led {
        0%, 92%, 100% { opacity: 1; }
        96% { opacity: 0.25; }
      }

      /* ---------- Health card ---------- */
      .health-card__top { display: flex; align-items: center; gap: 22px; }
      .health-card__verdict { font-size: 24px; margin: 4px 0 8px; }
      .health-card__desc { font-size: 13.5px; max-width: 30ch; }
      .health-card__factors { margin-top: 22px; display: flex; flex-direction: column; gap: 14px; }

      .factor-bar__label {
        display: flex; justify-content: space-between;
        font-size: 13px; color: var(--muted); margin-bottom: 6px;
      }
      .factor-bar__track {
        height: 7px; border-radius: 999px; background: rgba(255,255,255,0.06); overflow: hidden;
      }
      .factor-bar__fill { height: 100%; border-radius: 999px; transition: width 0.6s ease; }

      /* ---------- Ring gauge ---------- */
      .ring-gauge { position: relative; flex-shrink: 0; }
      .ring-gauge__arc { transition: stroke-dashoffset 0.6s ease; }
      .ring-gauge__center {
        position: absolute; inset: 0; display: flex; flex-direction: column;
        align-items: center; justify-content: center;
      }
      .ring-gauge__value { font-family: 'Reem Kufi', sans-serif; font-size: 22px; color: var(--sand); }
      .ring-gauge__sub { font-size: 11px; color: var(--muted2); }

      /* ---------- Status pill ---------- */
      .status-pill {
        display: inline-flex; align-items: center; gap: 6px;
        font-size: 12.5px; padding: 6px 12px; border-radius: 999px;
        background: color-mix(in srgb, var(--pill-color) 16%, transparent);
        border: 1px solid color-mix(in srgb, var(--pill-color) 40%, transparent);
        color: var(--pill-color);
      }
      .status-pill__dot { width: 6px; height: 6px; border-radius: 50%; background: var(--pill-color); }

      /* ---------- Crop explorer ---------- */
      .crop-explorer__tabs { display: flex; gap: 8px; margin: 6px 0 14px; flex-wrap: wrap; }
      .crop-tab {
        font-family: 'IBM Plex Sans Arabic', sans-serif;
        background: rgba(255,255,255,0.04); border: 1px solid var(--border-lime);
        color: var(--muted); padding: 8px 16px; border-radius: 999px; cursor: pointer;
        font-size: 13.5px; transition: all 0.2s;
      }
      .crop-tab--active { background: var(--lime); color: #0E1C13; border-color: var(--lime); font-weight: 600; }
      .crop-explorer__months { font-size: 13px; color: var(--muted2); margin-bottom: 14px; }
      .crop-explorer__chips { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 18px; }
      .crop-chip {
        font-size: 13px; padding: 7px 14px; border-radius: 999px;
        background: rgba(155,224,91,0.1); border: 1px solid var(--border-lime); color: var(--sand);
        animation: chip-in 0.35s ease backwards;
      }
      @keyframes chip-in {
        from { opacity: 0; transform: translateY(6px); }
        to { opacity: 1; transform: translateY(0); }
      }
      .crop-explorer__tip {
        display: flex; gap: 8px; align-items: flex-start;
        font-size: 13.5px; color: var(--muted); background: rgba(255,255,255,0.03);
        border-radius: var(--radius-sm); padding: 12px 14px; margin: 0;
      }
      .crop-explorer__tip svg { flex-shrink: 0; margin-top: 2px; color: var(--lime); }

      /* ---------- Feature cards ---------- */
      .feature-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 18px; }
      @media (max-width: 900px) { .feature-grid { grid-template-columns: 1fr; } }
      .feature-card {
        display: flex; align-items: center; gap: 16px; text-align: right;
        background: linear-gradient(165deg, var(--panel2), var(--panel1) 60%);
        border: 1px solid var(--border-lime); border-radius: var(--radius-md);
        padding: 20px; cursor: pointer; font-family: inherit; color: var(--sand);
        transition: transform 0.2s ease, border-color 0.2s ease;
      }
      .feature-card:hover { transform: translateY(-3px); border-color: var(--fc-color); }
      .feature-card__icon {
        display: grid; place-items: center; width: 46px; height: 46px; flex-shrink: 0;
        border-radius: 12px; background: color-mix(in srgb, var(--fc-color) 18%, transparent);
        color: var(--fc-color);
      }
      .feature-card__body { flex: 1; }
      .feature-card__body h4 { font-family: 'IBM Plex Sans Arabic', sans-serif; font-size: 15.5px; margin-bottom: 4px; }
      .feature-card__body p { font-size: 12.5px; margin: 0; }
      .feature-card__arrow { color: var(--muted2); transition: transform 0.2s ease; flex-shrink: 0; }
      .feature-card:hover .feature-card__arrow { transform: translateX(-4px); color: var(--fc-color); }

      /* ---------- Map ---------- */
      .map-wrap { position: relative; padding: 0; overflow: hidden; }
      .map-svg { width: 100%; height: auto; display: block; }
      .map-wave { animation: wave-drift 5s ease-in-out infinite; }
      @keyframes wave-drift {
        0%, 100% { transform: translateX(0); opacity: 0.35; }
        50% { transform: translateX(14px); opacity: 0.6; }
      }
      .map-ripple {
        transform-origin: 415px 345px;
        animation: ripple 4s ease-out infinite;
      }
      @keyframes ripple {
        0% { r: 12; opacity: 0.8; }
        100% { r: 60; opacity: 0; }
      }
      .map-overlay {
        position: absolute; top: 18px; left: 18px;
        background: linear-gradient(165deg, rgba(21,41,29,0.92), rgba(11,23,16,0.92));
        border: 1px solid var(--border-lime); border-radius: var(--radius-sm);
        padding: 14px 16px; backdrop-filter: blur(6px); min-width: 170px;
      }
      .map-overlay__title { font-size: 12px; color: var(--lime); margin: 0 0 8px; }
      .map-overlay__row {
        display: flex; align-items: center; gap: 8px; font-size: 13px; color: var(--muted);
        margin-bottom: 6px;
      }
      .map-overlay__row b { color: var(--sand); margin-inline-start: auto; font-family: 'IBM Plex Sans Arabic'; }
      .map-coords {
        position: absolute; bottom: 16px; right: 16px;
        background: rgba(11,23,16,0.85); border: 1px solid var(--border-lime);
        color: var(--muted); font-size: 12px; padding: 8px 14px; border-radius: 999px;
        direction: ltr;
      }

      /* ---------- Readings ---------- */
      .readings-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; }
      @media (max-width: 900px) { .readings-grid { grid-template-columns: 1fr; } }
      .sensor-card__head { display: flex; align-items: center; gap: 12px; margin-bottom: 18px; }
      .sensor-card__icon {
        display: grid; place-items: center; width: 42px; height: 42px; border-radius: 12px;
        background: color-mix(in srgb, var(--sc-color) 18%, transparent); color: var(--sc-color);
      }
      .sensor-card__head h4 { font-family: 'IBM Plex Sans Arabic', sans-serif; font-size: 15px; margin: 0; }
      .sensor-card__head p { font-size: 12px; margin: 2px 0 0; }
      .sensor-card__gauge {
        display: flex; flex-direction: column; align-items: center; gap: 10px;
        padding: 10px 0 18px;
      }
      .readings-note {
        display: flex; align-items: center; gap: 8px; font-size: 13px;
        color: var(--muted2); justify-content: center;
      }

      /* ---------- About ---------- */
      .steps-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 18px; }
      @media (max-width: 900px) { .steps-grid { grid-template-columns: repeat(2, 1fr); } }
      @media (max-width: 560px) { .steps-grid { grid-template-columns: 1fr; } }
      .step-card { position: relative; overflow: hidden; }
      .step-card__num {
        position: absolute; top: 10px; left: 16px; font-family: 'Reem Kufi', sans-serif;
        font-size: 34px; color: rgba(155,224,91,0.15);
      }
      .step-card__icon {
        display: grid; place-items: center; width: 44px; height: 44px; border-radius: 12px;
        background: rgba(155,224,91,0.12); color: var(--lime); margin-bottom: 14px;
      }
      .step-card h4 { font-size: 16px; margin-bottom: 6px; font-family: 'IBM Plex Sans Arabic', sans-serif; }
      .step-card p { font-size: 13px; margin: 0; }

      .spec-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
      @media (max-width: 640px) { .spec-grid { grid-template-columns: 1fr; } }
      .spec-row {
        display: flex; justify-content: space-between; gap: 10px;
        background: rgba(255,255,255,0.03); border-radius: var(--radius-sm);
        padding: 12px 16px; font-size: 13.5px;
      }
      .spec-row__label { color: var(--muted2); }
      .spec-row__value { color: var(--sand); font-weight: 500; }

      /* ---------- Chatbot ---------- */
      .chat-fab {
        position: fixed; bottom: 24px; left: 24px; z-index: 60;
        width: 58px; height: 58px; border-radius: 50%;
        background: linear-gradient(165deg, #16291D, #0B1710);
        border: 1.5px solid var(--border-lime);
        display: grid; place-items: center; cursor: pointer;
        box-shadow: 0 12px 30px -10px rgba(0,0,0,0.7), 0 0 0 0 rgba(155,224,91,0.4);
        transition: transform 0.2s ease;
      }
      .chat-fab:hover { transform: translateY(-3px) scale(1.04); }

      .robot-face__eyes rect { animation: blink 3.4s ease-in-out infinite; transform-origin: center; }

      @keyframes blink {
        0%, 92%, 100% { transform: scaleY(1); }
        95% { transform: scaleY(0.12); }
      }

      .chat-panel {
        position: fixed; bottom: 96px; left: 24px; z-index: 60;
        width: min(370px, calc(100vw - 32px));
        height: min(520px, calc(100vh - 150px));
        background: linear-gradient(165deg, #16291D, #0B1710);
        border: 1px solid var(--border-lime);
        border-radius: var(--radius-md);
        display: flex; flex-direction: column;
        box-shadow: 0 24px 60px -20px rgba(0,0,0,0.8);
        overflow: hidden;
      }
      .chat-panel__header {
        display: flex; align-items: center; gap: 12px;
        padding: 16px 18px; border-bottom: 1px solid var(--border-lime);
      }
      .chat-panel__avatar {
        display: grid; place-items: center; width: 42px; height: 42px; border-radius: 12px;
        background: rgba(155,224,91,0.1); border: 1px solid var(--border-lime);
      }
      .chat-panel__header h4 { font-size: 15px; margin: 0; font-family: 'IBM Plex Sans Arabic', sans-serif; }
      .chat-panel__header p {
        font-size: 12px; margin: 2px 0 0; display: flex; align-items: center; gap: 5px; color: var(--muted2);
      }
      .chat-panel__status-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--lime); }
      .chat-panel__close {
        margin-inline-start: auto; background: none; border: none; color: var(--muted);
        cursor: pointer; padding: 6px; border-radius: 8px;
      }
      .chat-panel__close:hover { background: rgba(255,255,255,0.06); }

      .chat-panel__body { flex: 1; overflow-y: auto; padding: 16px; display: flex; flex-direction: column; gap: 10px; }
      .chat-empty p { font-size: 13.5px; margin-bottom: 14px; }
      .chat-chips { display: flex; flex-direction: column; gap: 8px; }
      .chat-chip {
        text-align: right; font-family: 'IBM Plex Sans Arabic', sans-serif;
        background: rgba(155,224,91,0.06); border: 1px solid var(--border-lime); color: var(--sand);
        font-size: 13px; padding: 10px 14px; border-radius: 12px; cursor: pointer; transition: background 0.2s;
      }
      .chat-chip:hover { background: rgba(155,224,91,0.14); }

      .chat-bubble {
        max-width: 82%; padding: 10px 14px; border-radius: 14px; font-size: 13.5px; line-height: 1.6;
        white-space: pre-wrap;
      }
      .chat-bubble--user {
        align-self: flex-start;
        background: linear-gradient(135deg, var(--lime), #7bc746);
        color: #0E1C13; border-bottom-left-radius: 4px;
      }
      .chat-bubble--assistant {
        align-self: flex-end;
        background: rgba(255,255,255,0.04); border: 1px solid var(--border-lime);
        color: var(--sand); border-bottom-right-radius: 4px;
      }
      .chat-typing { display: flex; gap: 5px; padding: 14px; }
      .chat-typing span {
        width: 6px; height: 6px; border-radius: 50%; background: var(--muted2);
        animation: typing 1.2s ease-in-out infinite;
      }
      .chat-typing span:nth-child(2) { animation-delay: 0.15s; }
      .chat-typing span:nth-child(3) { animation-delay: 0.3s; }
      @keyframes typing {
        0%, 60%, 100% { transform: translateY(0); opacity: 0.5; }
        30% { transform: translateY(-4px); opacity: 1; }
      }
      .chat-error {
        align-self: center; font-size: 12.5px; color: #f2a08c;
        background: rgba(224,97,91,0.12); border: 1px solid rgba(224,97,91,0.3);
        padding: 8px 14px; border-radius: 10px; text-align: center;
      }

      .chat-panel__input {
        display: flex; gap: 8px; padding: 12px; border-top: 1px solid var(--border-lime);
      }
      .chat-panel__input input {
        flex: 1; background: rgba(255,255,255,0.04); border: 1px solid var(--border-lime);
        border-radius: 999px; padding: 10px 16px; color: var(--sand);
        font-family: 'IBM Plex Sans Arabic', sans-serif; font-size: 13.5px; outline: none;
      }
      .chat-panel__input input:focus { border-color: var(--lime); }
      .chat-panel__input button {
        display: grid; place-items: center; width: 40px; height: 40px; border-radius: 50%;
        background: var(--lime); color: #0E1C13; border: none; cursor: pointer; flex-shrink: 0;
      }
      .chat-panel__input button:disabled { opacity: 0.4; cursor: not-allowed; }

      @media (max-width: 480px) {
        .chat-fab { bottom: 16px; left: 16px; }
        .chat-panel { bottom: 84px; left: 12px; width: calc(100vw - 24px); }
      }

      @keyframes pulse {
        0%, 100% { opacity: 1; }
        50% { opacity: 0.35; }
      }

      @media (prefers-reduced-motion: reduce) {
        *, *::before, *::after {
          animation-duration: 0.001ms !important;
          animation-iteration-count: 1 !important;
          transition-duration: 0.001ms !important;
        }
      }
    `}</style>
  )
}
