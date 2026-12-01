import React, { useRef, useState, useEffect, useCallback, createContext, useContext } from 'react';
import { createPortal } from 'react-dom';
import {
  motion,
  AnimatePresence,
  useMotionValue,
  useSpring,
  useTransform,
  useMotionTemplate,
  useReducedMotion,
  useScroll,
  useInView,
} from 'framer-motion';
import { ArrowRight, BadgeCheck, BarChart3, ChevronDown, ChevronLeft, ChevronRight, Crown, Download, Medal, Sparkles, Trophy, Users2, X } from 'lucide-react';
import brochurePdf from '../assets/Brochure/HAKIRUSH_BROUCHER.pdf';

const GOLD = '#D4AF37';
const SILVER = '#C7CBD1';
const BRONZE = '#B8763E';
const RED = '#E50914';
const GREEN = '#34D399';
const EASE = [0.22, 1, 0.36, 1];

// Smoothing for scroll-scrubbed motion: follows the scrollbar exactly,
// but irons out mouse-wheel steps so nothing judders.
const SCRUB = { stiffness: 120, damping: 26, mass: 0.4 };

/* ------------------------------------------------------------------ */
/*  Hooks                                                               */
/* ------------------------------------------------------------------ */

const useMediaQuery = (query) => {
  const [matches, setMatches] = useState(false);
  useEffect(() => {
    const mql = window.matchMedia(query);
    const update = () => setMatches(mql.matches);
    update();
    mql.addEventListener('change', update);
    return () => mql.removeEventListener('change', update);
  }, [query]);
  return matches;
};

// Pointer tilt. The ref belongs on a NON-rotating wrapper so the measured
// rect stays stable while the card inside rotates.
const useTilt = (strength = 10, disabled = false) => {
  const ref = useRef(null);
  const [isHovered, setIsHovered] = useState(false);
  const x = useMotionValue(0);
  const y = useMotionValue(0);

  const spring = { stiffness: 220, damping: 20, mass: 0.6 };
  const rotateX = useSpring(useTransform(y, [-0.5, 0.5], [strength, -strength]), spring);
  const rotateY = useSpring(useTransform(x, [-0.5, 0.5], [-strength, strength]), spring);

  const onPointerMove = (e) => {
    if (disabled || !ref.current || e.pointerType === 'touch') return;
    const rect = ref.current.getBoundingClientRect();
    x.set((e.clientX - rect.left) / rect.width - 0.5);
    y.set((e.clientY - rect.top) / rect.height - 0.5);
  };
  const onPointerEnter = (e) => {
    if (disabled || e.pointerType === 'touch') return;
    setIsHovered(true);
  };
  const onPointerLeave = () => {
    x.set(0);
    y.set(0);
    setIsHovered(false);
  };

  return { ref, x, y, rotateX, rotateY, isHovered, handlers: { onPointerMove, onPointerEnter, onPointerLeave } };
};

/* Mirrors the Tailwind grid breakpoints so stagger order matches layout */
const useResponsiveCols = (breakpoints) => {
  const getCols = () => {
    if (typeof window === 'undefined') return breakpoints[0].cols;
    const w = window.innerWidth;
    let cols = breakpoints[0].cols;
    for (const bp of breakpoints) if (w >= bp.min) cols = bp.cols;
    return cols;
  };
  const [cols, setCols] = useState(getCols);

  useEffect(() => {
    let frame = null;
    const onResize = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setCols(getCols()));
    };
    onResize();
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      if (frame) cancelAnimationFrame(frame);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return cols;
};

const MONTH_BREAKPOINTS = [
  { min: 0, cols: 1 },
  { min: 640, cols: 2 },
  { min: 1024, cols: 3 },
  { min: 1280, cols: 6 },
];

const STEP_BREAKPOINTS = [
  { min: 0, cols: 1 },
  { min: 640, cols: 2 },
  { min: 1280, cols: 4 },
];

/* ------------------------------------------------------------------ */
/*  Shared signature pieces                                             */
/* ------------------------------------------------------------------ */

const CornerMark = ({ corner, active }) => {
  const pos = {
    tl: 'top-3 left-3 border-t border-l',
    tr: 'top-3 right-3 border-t border-r',
    bl: 'bottom-3 left-3 border-b border-l',
    br: 'bottom-3 right-3 border-b border-r',
  }[corner];
  const d = active ? 3 : 0;
  const shift = { tl: { x: -d, y: -d }, tr: { x: d, y: -d }, bl: { x: -d, y: d }, br: { x: d, y: d } }[corner];

  return (
    <motion.span
      className={`pointer-events-none absolute h-3.5 w-3.5 ${pos}`}
      initial={false}
      animate={{
        ...shift,
        opacity: active ? 1 : 0.5,
        borderColor: active ? RED : 'rgba(212,175,55,0.35)',
      }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
    />
  );
};

/* One-pass gold→red foil sweep — never loops */
const FoilSweep = ({ active, reduceMotion }) => (
  <motion.div
    className="pointer-events-none absolute inset-0 rounded-[inherit]"
    style={{
      background: `linear-gradient(115deg, transparent 30%, ${GOLD}22 45%, ${RED}2A 50%, ${GOLD}22 55%, transparent 70%)`,
    }}
    initial={{ x: '-120%' }}
    animate={{ x: active && !reduceMotion ? '120%' : '-120%' }}
    transition={{ duration: 0.9, ease: 'easeInOut' }}
  />
);

/* ------------------------------------------------------------------ */
/*  Text animation                                                      */
/* ------------------------------------------------------------------ */

const ScrollRevealWord = ({ word, index, total, scrollYProgress }) => {
  const start = index / total;
  const end = start + 1 / total;
  const opacity = useTransform(scrollYProgress, [start, end], [0.25, 1]);
  const color = useTransform(scrollYProgress, [start, end], ['rgba(255,255,255,0.3)', 'rgba(255,255,255,1)']);
  return (
    <motion.span style={{ opacity, color }} className="inline-block">
      {word}
      {' '}
    </motion.span>
  );
};

const ScrollRevealText = ({ text, className = '' }) => {
  const ref = useRef(null);
  const reduceMotion = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.9', 'start 0.25'] });
  const words = text.split(' ');

  if (reduceMotion) {
    return (
      <p ref={ref} className={className}>
        {text}
      </p>
    );
  }
  return (
    <p ref={ref} className={className}>
      {words.map((word, i) => (
        <ScrollRevealWord key={i} word={word} index={i} total={words.length} scrollYProgress={scrollYProgress} />
      ))}
    </p>
  );
};

// Words flip up out of a 3D hinge. The in-view trigger sits on the whole
// heading — a word inside an overflow mask never counts as "in view".
const RiseWords = ({ text, className = '', delayOffset = 0, play }) => {
  const reduceMotion = useReducedMotion();
  const shown = reduceMotion || play;
  const hidden = { y: '105%', rotateX: -75, opacity: 0 };
  const words = text.split(' ');
  // once the last word has landed, render plain text: keeping the 3D setup after the reveal
  // left every headline word as its own GPU layer for the rest of the visit
  const [done, setDone] = useState(false);

  return words.map((word, i) => (
    <React.Fragment key={i}>
      <span className="inline-block overflow-hidden pb-[0.12em] align-bottom" style={done ? undefined : { perspective: 600 }}>
        {done ? (
          <span className={`inline-block ${className}`}>{word}</span>
        ) : (
          <motion.span
            className={`inline-block ${className}`}
            style={{ transformOrigin: '50% 100%' }}
            initial={reduceMotion ? false : hidden}
            animate={shown ? { y: '0%', rotateX: 0, opacity: 1 } : hidden}
            transition={{ duration: 0.85, delay: shown ? delayOffset + i * 0.05 : 0, ease: EASE }}
            onAnimationComplete={() => {
              if (shown && i === words.length - 1) setDone(true);
            }}
          >
            {word}
          </motion.span>
        )}
      </span>{' '}
    </React.Fragment>
  ));
};

const AnimatedHeading = ({ as: Tag = 'h2', lead, accent, className = '' }) => {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, amount: 0.2 });
  const leadCount = lead.split(' ').length;

  return (
    <Tag ref={ref} className={className}>
      <RiseWords text={lead} play={inView} />
      {accent && <RiseWords text={accent} className="text-red-600" delayOffset={leadCount * 0.05 + 0.05} play={inView} />}
    </Tag>
  );
};

/* ------------------------------------------------------------------ */
/*  Rolling numbers (re-roll every time they enter view)                */
/* ------------------------------------------------------------------ */

const DIGIT_HEIGHT_EM = 1;

const RollingDigit = ({ char, play, delay }) => {
  const reduceMotion = useReducedMotion();
  if (!/[0-9]/.test(char)) {
    return (
      <motion.span
        className="inline-block"
        style={{ height: `${DIGIT_HEIGHT_EM}em`, lineHeight: `${DIGIT_HEIGHT_EM}em` }}
        initial={{ opacity: 0, y: 8 }}
        animate={play ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
        transition={{ duration: 0.35, delay: reduceMotion ? 0 : delay, ease: 'easeOut' }}
      >
        {char}
      </motion.span>
    );
  }
  const target = Number(char);
  return (
    <span
      className="relative inline-block overflow-hidden align-bottom"
      style={{ height: `${DIGIT_HEIGHT_EM}em`, lineHeight: `${DIGIT_HEIGHT_EM}em` }}
    >
      <span className="invisible">0</span>
      <motion.span
        className="absolute left-0 top-0"
        initial={{ y: 0 }}
        animate={reduceMotion || play ? { y: `-${target * DIGIT_HEIGHT_EM}em` } : { y: 0 }}
        transition={reduceMotion ? { duration: 0 } : { duration: 0.9, delay, ease: EASE }}
      >
        {Array.from({ length: 10 }).map((_, n) => (
          <span key={n} className="block" style={{ height: `${DIGIT_HEIGHT_EM}em` }}>
            {n}
          </span>
        ))}
      </motion.span>
    </span>
  );
};

const RollingNumber = ({ value, className = '' }) => {
  const ref = useRef(null);
  const inView = useInView(ref, { once: false, margin: '-10% 0px -10% 0px' });
  return (
    <span ref={ref} className={`inline-flex tabular-nums ${className}`}>
      {String(value)
        .split('')
        .map((char, i) => (
          <RollingDigit key={i} char={char} play={inView} delay={i * 0.08} />
        ))}
    </span>
  );
};

/* ------------------------------------------------------------------ */
/*  Data                                                                */
/* ------------------------------------------------------------------ */

const roadToGloryMonths = [
  { month: 'January', theme: 'Ignite', icon: Sparkles, event: 'Corporate Marathon', sponsor: 'Performance Apparel', badge: 'Launch Badge' },
  { month: 'February', theme: 'Compete', icon: Trophy, event: 'Corporate Cricket Cup', sponsor: 'Sports Gear', badge: 'Rising Momentum' },
  { month: 'March', theme: 'Precision', icon: BarChart3, event: 'Corporate Badminton Masters', sponsor: 'Wellness Partners', badge: 'Precision Master' },
  { month: 'April', theme: 'Strategy', icon: Users2, event: 'Corporate Table Tennis League', sponsor: 'Lifestyle Brand', badge: 'Strategy Edge' },
  { month: 'May', theme: 'Wellness', icon: BadgeCheck, event: 'Corporate Fitness Challenge', sponsor: 'Health Alliance', badge: 'Wellness Warrior' },
  { month: 'June', theme: 'Momentum', icon: Trophy, event: 'Corporate Pickleball Open', sponsor: 'Community Partners', badge: 'Momentum Builder' },
  { month: 'July', theme: 'Unity', icon: Users2, event: 'Corporate Indoor Games', sponsor: 'Culture Sponsors', badge: 'Team Builder' },
  { month: 'August', theme: 'Spirit', icon: Sparkles, event: 'Independence Sports Festival', sponsor: 'National Partners', badge: 'Spirit Champion' },
  { month: 'September', theme: 'Strength', icon: Trophy, event: 'Corporate Football Cup', sponsor: 'Performance Partners', badge: 'Game Changer' },
  { month: 'October', theme: 'Celebrate', icon: BadgeCheck, event: 'Festival Sports Carnival', sponsor: 'Festival Sponsors', badge: 'Culture Builder' },
  { month: 'November', theme: 'Championship', icon: Crown, event: 'Corporate Sports Week', sponsor: 'Leadership Sponsors', badge: 'Elite Performer' },
  { month: 'December', theme: 'Legacy', icon: Crown, event: 'Corporate Grand Finale', sponsor: 'Annual Partners', badge: 'Legend' },
];

const rankingCriteria = [
  { label: 'Participation', value: '40%' },
  { label: 'Performance', value: '30%' },
  { label: 'Consistency', value: '15%' },
  { label: 'Sportsmanship', value: '10%' },
  { label: 'Community Engagement', value: '5%' },
];
const CRITERIA_COLORS = [RED, GOLD, SILVER, BRONZE, '#6E6E6E'];

/* HAKI RANK data comes live from the portal's shared client standings
   (Admin → Clients → Performance). Only the data is shared; the UI is ours. */
const PORTAL_API_URL = (import.meta.env.VITE_PORTAL_API_URL || 'https://hakirush-portal-backend.vercel.app').replace(/\/$/, '');

const toEntry = (row) => ({
  rank: row.rank,
  name: row.name,
  logo: row.logo || row.logoUrl || row.companyLogo || row.image || row.avatar || null,
  // company logo from the portal (accepts whichever field name the API uses)
  logo: row.logo || row.logoUrl || row.companyLogo || row.image || row.avatar || null,
  played: row.played ?? 0,
  won: row.won ?? 0,
  lost: row.lost ?? 0,
  points: row.points ?? 0,
  xp: String(row.points ?? 0), // numeric string: feeds the existing bars / gap maths
});

const useHakiRank = () => {
  const [state, setState] = useState({ status: 'loading', entries: [], updatedAt: null });

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${PORTAL_API_URL}/api/public/haki-rank`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        const entries = (data?.standings || []).map(toEntry);
        setState({ status: entries.length ? 'ready' : 'empty', entries, updatedAt: data?.updatedAt || null });
      })
      .catch((err) => {
        if (err.name !== 'AbortError') setState({ status: 'error', entries: [], updatedAt: null });
      });
    return () => controller.abort();
  }, []);

  return state;
};

const xpRules = [
  'Event Participation', 'Team Registration', 'Match Victory', 'Tournament Winner', 'Runner Up',
  'Fair Play Award', 'Best Team Spirit', 'Attendance', 'Volunteer Participation', 'Special Recognition',
];

const badges = ['Early Challenger', 'Team Performer', 'Precision Master', 'Strategic Thinker', 'Wellness Warrior', 'Momentum Builder', 'Team Builder', 'Spirit Champion', 'Game Changer', 'Culture Builder', 'Elite Performer', 'Legend'];

const journeySteps = [
  { title: 'Join HAKIRUSH', icon: Sparkles, blurb: 'Start your journey with the community.' },
  { title: 'Receive Team Jerseys', icon: Users2, blurb: 'Gear up and represent your organization.' },
  { title: 'Participate in Monthly Experiences', icon: Trophy, blurb: 'Show up, compete, and connect.' },
  { title: 'Earn Experience Points (XP)', icon: BadgeCheck, blurb: 'Collect progress with every milestone.' },
  { title: 'Unlock Achievement Badges', icon: BarChart3, blurb: 'Celebrate distinction and consistency.' },
  { title: 'Improve HAKI RANK', icon: Crown, blurb: 'Rise through recognition and Roadtoglory.' },
  { title: 'Represent Your Organization', icon: Sparkles, blurb: 'Lead with pride and team spirit.' },
  { title: 'Become Annual Champions', icon: Trophy, blurb: 'Finish the year as a standout team.' },
];

const tierFor = (rank) => {
  if (rank === 1) return { color: GOLD, icon: Crown, label: '1st' };
  if (rank === 2) return { color: SILVER, icon: null, label: '2nd' };
  if (rank === 3) return { color: BRONZE, icon: null, label: '3rd' };
  return null;
};

const initials = (name) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

const parseXP = (xpStr) => parseInt(String(xpStr).replace(/[^\d]/g, ''), 10) || 0;

/* ------------------------------------------------------------------ */
/*  ScrollCard3D — the shared 3D card shell                             */
/*                                                                      */
/*  • Scroll-scrubbed "card deal" entrance: flips up off the table and  */
/*    swings in from the side, tied to scroll POSITION (reverses on     */
/*    scroll up, freezes when you stop).                                */
/*  • Row-wave stagger: cards in a row land one after another.          */
/*  • Content sits on real Z planes (<Layer depth>) that pop off the    */
/*    surface as the card lands, and further on hover.                  */
/*  • Pointer tilt + glare + rim light + shadow that follows the tilt.  */
/*  • The clipped surface is a separate layer, so overflow-hidden never */
/*    flattens the 3D content (the bug in the original cards).          */
/* ------------------------------------------------------------------ */

const DepthContext = createContext(null);

const Layer = ({ depth = 20, as = 'div', className = '', style, children }) => {
  const pop = useContext(DepthContext);
  const reduceMotion = useReducedMotion();
  const z = useTransform(pop, (v) => v * depth);
  const Comp = motion[as];
  return (
    <Comp className={className} style={{ ...style, z: reduceMotion ? depth : z, transformStyle: 'preserve-3d' }}>
      {children}
    </Comp>
  );
};

const ScrollCard3D = ({
  index,
  cols,
  radius = 20,
  tilt = 12,
  surface = '#111111',
  padding = 'p-5',
  ghost,
  children,
}) => {
  const reduceMotion = useReducedMotion();
  const canHover = useMediaQuery('(hover: hover) and (pointer: fine)');
  const interactive = canHover && !reduceMotion;
  const { ref, x, y, rotateX, rotateY, isHovered, handlers } = useTilt(tilt, !interactive);

  // Row-wave ordering: alternate rows come from alternate sides
  const row = Math.floor(index / cols);
  const col = index % cols;
  const fromLeft = cols === 1 ? index % 2 === 0 : row % 2 === 0;
  const side = fromLeft ? -1 : 1;
  const order = fromLeft ? col : cols - 1 - col;
  const s = cols > 1 ? (order / (cols - 1)) * 0.3 : 0;
  const range = [s, 1];

  // Entrance — scrubbed from "top touches bottom of screen" to "top at 60%"
  const { scrollYProgress: enterRaw } = useScroll({ target: ref, offset: ['start end', 'start 0.6'] });
  const enter = useSpring(enterRaw, SCRUB);

  const enterX = useTransform(enter, range, [side * 140, 0]);
  const enterY = useTransform(enter, range, [130, 0]);
  const enterZ = useTransform(enter, range, [-300, 0]);
  const enterRotX = useTransform(enter, range, [60, 0]);
  const enterRotY = useTransform(enter, range, [side * 40, 0]);
  const enterRotZ = useTransform(enter, range, [side * 6, 0]);
  const enterScale = useTransform(enter, range, [0.82, 1]);
  const enterOpacity = useTransform(enter, [s, s + (1 - s) * 0.45], [0, 1]);

  // Travel — keeps tipping back as it leaves the top of the screen
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const travel = useSpring(scrollYProgress, SCRUB);
  const travelTiltX = useTransform(travel, [0, 0.55, 1], [0, 0, -16]);
  const travelTiltY = useTransform(travel, [0, 0.55, 1], [0, 0, side * -8]);
  const exitY = useTransform(travel, [0.6, 1], [0, -36]);
  const exitOpacity = useTransform(travel, [0.82, 1], [1, 0.4]);

  const combinedY = useTransform([enterY, exitY], ([a, b]) => a + b);
  const combinedOpacity = useTransform([enterOpacity, exitOpacity], ([a, b]) => a * b);

  // Hover hands control from scroll-tilt to pointer-tilt without snapping
  const hoverMix = useSpring(0, { stiffness: 180, damping: 24 });
  useEffect(() => {
    hoverMix.set(isHovered ? 1 : 0);
  }, [isHovered, hoverMix]);
  const blendedX = useTransform([rotateX, travelTiltX, hoverMix], ([t, sc, m]) => t * m + sc * (1 - m));
  const blendedY = useTransform([rotateY, travelTiltY, hoverMix], ([t, sc, m]) => t * m + sc * (1 - m));

  // Layer separation: 0 while flat, 1 once landed, 1.5 on hover
  // content lifts onto its depth planes on hover only: permanent depth turned every piece of
  // text/icon in every card into its own GPU layer for the whole page
  const pop = useTransform(hoverMix, (m) => m * 1.5);

  const glareX = useTransform(x, (v) => `${(v + 0.5) * 100}%`);
  const glareY = useTransform(y, (v) => `${(v + 0.5) * 100}%`);
  const glare = useMotionTemplate`radial-gradient(380px circle at ${glareX} ${glareY}, rgba(255,255,255,0.10), rgba(229,9,20,0.12) 30%, transparent 60%)`;

  // pointer tilt only (0 unless hovered): tying these to scroll repainted every card each scroll frame
  const shadow = useTransform([rotateX, rotateY], ([rx, ry]) => {
    const sx = -ry * 2.2;
    const sy = 24 + rx * 2.2;
    return `${sx}px ${sy}px 56px -22px rgba(0,0,0,0.95), ${sx * 0.4}px ${sy * 0.4}px 28px -16px rgba(229,9,20,0.28)`;
  });

  const rim = useTransform([rotateX, rotateY], ([rx, ry]) => {
    const angle = Math.atan2(rx, -ry) * (180 / Math.PI) + 90;
    const strength = Math.min(1, Math.hypot(rx, ry) / 16);
    return `linear-gradient(${angle}deg, rgba(255,255,255,${0.18 * strength}), transparent 35%)`;
  });

  return (
    <div ref={ref} {...handlers} className="h-full" style={{ perspective: 1000 }}>
      <motion.div
        className="h-full will-change-transform"
        style={
          reduceMotion
            ? undefined
            : {
                transformStyle: 'preserve-3d',
                transformOrigin: '50% 100%',
                x: enterX,
                y: combinedY,
                z: enterZ,
                rotateX: enterRotX,
                rotateY: enterRotY,
                rotateZ: enterRotZ,
                scale: enterScale,
                opacity: combinedOpacity,
              }
        }
      >
        <motion.article
          className={`relative flex h-full flex-col ${padding}`}
          style={{
            borderRadius: radius,
            rotateX: reduceMotion ? 0 : blendedX,
            rotateY: reduceMotion ? 0 : blendedY,
            boxShadow: reduceMotion ? '0 20px 50px -24px rgba(0,0,0,0.85)' : shadow,
            transformStyle: 'preserve-3d',
          }}
          animate={{ z: isHovered ? 50 : 0, scale: isHovered ? 1.02 : 1 }}
          transition={{ type: 'spring', stiffness: 260, damping: 22 }}
        >
          {/* clipped surface — separate from content so 3D survives */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden" style={{ borderRadius: radius }}>
            <div
              className="absolute inset-0"
              style={{ background: 'linear-gradient(135deg, rgba(255,255,255,0.09), rgba(255,255,255,0.02))' }}
            />
            <div
              className="absolute inset-0 transition-opacity duration-500"
              style={{
                background: `linear-gradient(135deg, ${GOLD}90, rgba(255,255,255,0.05) 45%, ${RED}70)`,
                opacity: isHovered ? 1 : 0,
              }}
            />
            <div
              className="absolute inset-px"
              style={{
                borderRadius: radius - 1,
                backgroundColor: surface,
                backgroundImage:
                  'repeating-linear-gradient(135deg, rgba(255,255,255,0.022) 0px, rgba(255,255,255,0.022) 1px, transparent 1px, transparent 10px)',
              }}
            />
            {!reduceMotion && <motion.div className="absolute inset-0" style={{ background: rim }} />}
            <div className="absolute inset-x-6 top-px h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />
            <motion.div
              className="absolute inset-0 transition-opacity duration-300"
              style={{ background: glare, opacity: isHovered ? 1 : 0 }}
            />
            <FoilSweep active={isHovered} reduceMotion={reduceMotion} />
            {ghost && (
              <span
                className="absolute -top-5 right-2 select-none font-black leading-none text-white transition-opacity duration-500"
                style={{ fontSize: '5.5rem', opacity: isHovered ? 0.08 : 0.04 }}
              >
                {ghost}
              </span>
            )}
          </div>

          <CornerMark corner="tl" active={isHovered} />
          <CornerMark corner="tr" active={isHovered} />
          <CornerMark corner="bl" active={isHovered} />
          <CornerMark corner="br" active={isHovered} />

          <DepthContext.Provider value={pop}>
            {typeof children === 'function' ? children({ isHovered, reduceMotion }) : children}
          </DepthContext.Provider>
        </motion.article>
      </motion.div>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/*  Month card                                                          */
/* ------------------------------------------------------------------ */

const MonthCard3D = ({ item, index, cols }) => {
  const Icon = item.icon;

  return (
    <ScrollCard3D index={index} cols={cols} padding="p-4" tilt={12} ghost={String(index + 1).padStart(2, '0')}>
      {({ isHovered, reduceMotion }) => (
        <>
          <Layer depth={30} className="relative flex items-center justify-between gap-3">
            <div
              className="rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.3em] text-[#E50914] transition-colors duration-300"
              style={{ background: isHovered ? `${RED}2E` : `${RED}1F` }}
            >
              {item.month}
            </div>
            <div className="text-xs font-medium text-[#A8A8A8]">{item.theme}</div>
          </Layer>

          <Layer
            depth={16}
            className="relative mt-4 rounded-[16px] border border-white/10 bg-gradient-to-br from-[#242424] via-[#161616] to-[#0D0D0D] p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]"
          >
            <div
              className="flex min-h-[112px] flex-col justify-between rounded-[14px] border border-white/10 bg-[radial-gradient(circle_at_top_left,rgba(229,9,20,0.18),transparent_55%)] p-3"
              style={{ transformStyle: 'preserve-3d' }}
            >
              <Layer depth={44} className="relative inline-flex h-9 w-9 items-center justify-center">
                <motion.span
                  className="absolute inset-0 rounded-full opacity-70"
                  style={{
                    background: `conic-gradient(from 0deg, ${GOLD}, transparent 30%, transparent 70%, ${GOLD})`,
                    mask: 'radial-gradient(farthest-side, transparent calc(100% - 1.5px), #000 calc(100% - 1.5px))',
                    WebkitMask: 'radial-gradient(farthest-side, transparent calc(100% - 1.5px), #000 calc(100% - 1.5px))',
                  }}
                  animate={{ rotate: isHovered && !reduceMotion ? 360 : 0 }}
                  transition={{ duration: 2.2, ease: 'linear', repeat: isHovered && !reduceMotion ? Infinity : 0 }}
                />
                <motion.div
                  animate={{ scale: isHovered ? 1.12 : 1 }}
                  transition={{ type: 'spring', stiffness: 300, damping: 18 }}
                  className="relative flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-[#E50914]"
                >
                  <Icon size={15} />
                </motion.div>
              </Layer>

              <Layer depth={24}>
                <div className="text-sm font-semibold text-white">{item.event}</div>
                <div className="mt-2 text-[11px] uppercase tracking-[0.25em] text-[#E50914]">{item.badge}</div>
              </Layer>
            </div>
          </Layer>

          <Layer depth={10} className="relative mt-3 text-xs leading-5 text-[#A8A8A8]">
            Sponsor: <span className="text-[#CFCFCF]">{item.sponsor}</span>
          </Layer>
        </>
      )}
    </ScrollCard3D>
  );
};

/* ------------------------------------------------------------------ */
/*  Year rail — fills month by month as you scroll the timeline         */
/* ------------------------------------------------------------------ */

const RailTick = ({ index, total, label, fill }) => {
  const reduceMotion = useReducedMotion();
  const at = index / (total - 1);
  const lit = useTransform(fill, [Math.max(0, at - 0.04), at], [0, 1]);
  const scale = useTransform(lit, [0, 1], [0.7, 1.15]);
  const bg = useTransform(lit, [0, 1], ['rgba(255,255,255,0.18)', GOLD]);
  const glow = useTransform(lit, [0, 1], ['0 0 0px rgba(212,175,55,0)', '0 0 12px rgba(212,175,55,0.7)']);
  const labelOpacity = useTransform(lit, [0, 1], [0.35, 1]);
  const shift = index === 0 ? '0%' : index === total - 1 ? '-100%' : '-50%';

  return (
    <div className="absolute top-0" style={{ left: `${at * 100}%` }}>
      <motion.span
        className="absolute -top-[4px] block h-2 w-2 rounded-full"
        style={{
          x: shift,
          backgroundColor: reduceMotion ? GOLD : bg,
          scale: reduceMotion ? 1 : scale,
          boxShadow: reduceMotion ? 'none' : glow,
        }}
      />
      <motion.span
        className="absolute top-3 hidden whitespace-nowrap text-[10px] font-semibold uppercase tracking-[0.2em] text-white sm:block"
        style={{ x: shift, opacity: reduceMotion ? 1 : labelOpacity }}
      >
        {label}
      </motion.span>
    </div>
  );
};

const YearRail = ({ targetRef }) => {
  const reduceMotion = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: targetRef, offset: ['start 0.85', 'end 0.6'] });
  const fill = useSpring(scrollYProgress, SCRUB);

  return (
    <div className="relative mt-8 h-8 sm:h-10">
      <div className="absolute inset-x-0 top-0 h-px bg-white/10" />
      <motion.div
        className="absolute inset-x-0 top-0 h-px origin-left"
        style={{ scaleX: reduceMotion ? 1 : fill, background: `linear-gradient(90deg, ${RED}, ${GOLD})` }}
      />
      {roadToGloryMonths.map((m, i) => (
        <RailTick key={m.month} index={i} total={roadToGloryMonths.length} label={m.month.slice(0, 3)} fill={fill} />
      ))}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/*  Step card                                                           */
/* ------------------------------------------------------------------ */

const StepCard3D = ({ step, index, cols, isLast }) => {
  const Icon = step.icon;

  return (
    <ScrollCard3D index={index} cols={cols} surface="#070707" tilt={10} ghost={String(index + 1).padStart(2, '0')}>
      {({ isHovered }) => (
        <>
          <Layer depth={38} className="relative flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <motion.div
                animate={{ rotate: isHovered ? [0, -10, 8, 0] : 0, scale: isHovered ? 1.08 : 1 }}
                transition={{ duration: 0.6, ease: 'easeOut' }}
                className="flex h-10 w-10 items-center justify-center rounded-full border text-[#E50914]"
                style={{
                  borderColor: isHovered ? `${RED}66` : `${RED}33`,
                  background: `${RED}1A`,
                  boxShadow: isHovered ? `0 10px 26px -8px ${RED}99` : `0 0 20px ${RED}1F`,
                  transition: 'border-color 0.3s, box-shadow 0.3s',
                }}
              >
                <Icon size={16} />
              </motion.div>
              <div className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.3em] text-[#A8A8A8]">
                Step {index + 1}
              </div>
            </div>
            <div className="text-[10px] uppercase tracking-[0.28em]" style={{ color: isLast ? GOLD : RED }}>
              {isLast ? 'Finale' : 'Next'}
            </div>
          </Layer>

          <Layer depth={26} className="relative mt-4 text-sm font-semibold leading-7 text-[#F3F3F3]">
            {step.title}
          </Layer>
          <Layer depth={16} as="p" className="relative mt-2 flex-1 text-sm leading-6 text-[#8E8E8E]">
            {step.blurb}
          </Layer>

          <Layer
            depth={10}
            className="relative mt-5 flex items-center justify-between border-t border-white/10 pt-3 text-[10px] uppercase tracking-[0.28em] text-[#A8A8A8]"
          >
            <span>Progression</span>
            <div className="flex items-center gap-2">
              <motion.div
                className="h-px bg-gradient-to-r from-white/20 via-white/40 to-[#E50914]/70"
                initial={false}
                animate={{ width: isHovered ? 48 : 32 }}
                transition={{ duration: 0.35, ease: EASE }}
              />
              <motion.span animate={{ x: isHovered ? 3 : 0 }} transition={{ duration: 0.3 }} className="inline-flex">
                {isLast ? <Crown size={12} style={{ color: GOLD }} /> : <ArrowRight size={12} className="text-[#E50914]" />}
              </motion.span>
            </div>
          </Layer>
        </>
      )}
    </ScrollCard3D>
  );
};

/* ------------------------------------------------------------------ */
/*  Leaderboard pieces                                                  */
/* ------------------------------------------------------------------ */

const RankBadge = ({ rank }) => {
  const tier = tierFor(rank);
  if (!tier) {
    return (
      <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/10 text-xs font-semibold text-[#A8A8A8]">
        {rank}
      </span>
    );
  }
  const Icon = tier.icon;
  return (
    <span
      className="relative inline-flex h-7 w-7 items-center justify-center overflow-hidden rounded-full text-xs font-bold text-[#0D0D0D]"
      style={{ background: `linear-gradient(135deg, ${tier.color}, ${tier.color}CC)`, boxShadow: `0 0 14px ${tier.color}55` }}
    >
      {rank === 1 && (
        <motion.span
          className="absolute inset-0"
          style={{ background: 'linear-gradient(115deg, transparent 35%, rgba(255,255,255,0.7) 50%, transparent 65%)' }}
          animate={{ x: ['-120%', '120%'] }}
          transition={{ duration: 1.6, repeat: Infinity, repeatDelay: 2.4, ease: 'easeInOut' }}
        />
      )}
      <span className="relative">{Icon ? <Icon size={13} /> : rank}</span>
    </span>
  );
};

const XPBar = ({ xp, max, tierColor }) => {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-10% 0px' });
  const reduceMotion = useReducedMotion();
  const value = parseXP(xp);
  const pct = max > 0 ? Math.max(6, Math.round((value / max) * 100)) : 6;
  const color = tierColor || RED;

  return (
    <div ref={ref} className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-white/5">
      <motion.div
        className="h-full rounded-full"
        style={{ background: `linear-gradient(90deg, ${color}, ${color}99)` }}
        initial={{ width: 0 }}
        animate={{ width: reduceMotion || inView ? `${pct}%` : 0 }}
        transition={{ duration: 0.9, ease: EASE }}
      />
    </div>
  );
};

/* Weighting bar — the five criteria as one stacked bar */
const CriteriaBar = () => {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-10% 0px' });
  const reduceMotion = useReducedMotion();

  return (
    <div ref={ref} className="mb-6 flex h-2 w-full gap-[2px] overflow-hidden rounded-full bg-white/5">
      {rankingCriteria.map((c, i) => (
        <motion.div
          key={c.label}
          className="h-full first:rounded-l-full last:rounded-r-full"
          style={{ background: CRITERIA_COLORS[i] }}
          initial={{ width: 0 }}
          animate={{ width: reduceMotion || inView ? c.value : 0 }}
          transition={{ duration: 0.9, delay: reduceMotion ? 0 : i * 0.12, ease: EASE }}
        />
      ))}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/*  HAKI RANK leaderboard — podium + standings                          */
/* ------------------------------------------------------------------ */

const formatXP = (n) => n.toLocaleString('en-IN');

/* Team crest — initials on a ring; podium tiers get a slowly turning foil ring */
const Crest = ({ name, logo, size = 40, tier, spin = false }) => {
  const reduceMotion = useReducedMotion();
  const [logoFailed, setLogoFailed] = useState(false);
  const showLogo = logo && !logoFailed;
  const color = tier ? tier.color : '#8E8E8E';

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <motion.span
        className="absolute inset-0 rounded-full"
        style={{
          background: tier
            ? `conic-gradient(from 0deg, ${color}, ${color}22 30%, ${color} 50%, ${color}22 80%, ${color})`
            : 'linear-gradient(135deg, rgba(255,255,255,0.18), rgba(255,255,255,0.04))',
        }}
        animate={spin && !reduceMotion ? { rotate: 360 } : undefined}
        transition={spin ? { duration: 6, repeat: Infinity, ease: 'linear' } : undefined}
      />
      <span
        className="absolute inset-[2px] flex items-center justify-center overflow-hidden rounded-full font-bold"
        style={{
          background: showLogo ? '#ffffff' : tier ? `radial-gradient(circle at 35% 30%, #2a2a2a, #0d0d0d 70%)` : '#141414',
          color: tier ? color : '#CFCFCF',
          fontSize: size * 0.32,
          boxShadow: tier ? `inset 0 0 ${size * 0.25}px ${color}33` : 'none',
        }}
      >
        {showLogo ? (
          <img
            src={logo}
            alt={`${name} logo`}
            loading="lazy"
            draggable={false}
            onError={() => setLogoFailed(true)}
            className="h-full w-full object-contain p-[12%]"
          />
        ) : (
          initials(name)
        )}
      </span>
    </div>
  );
};

/* ---------------- Podium ---------------- */

const PODIUM = {
  1: { h: 'h-[118px] sm:h-[150px]', crest: 76, range: [0.3, 1] },
  2: { h: 'h-[86px] sm:h-[112px]', crest: 60, range: [0.15, 0.8] },
  3: { h: 'h-[64px] sm:h-[86px]', crest: 60, range: [0, 0.65] },
};

const PodiumColumn = ({ entry, progress }) => {
  const reduceMotion = useReducedMotion();
  const openProfile = useOpenProfile();
  const tier = tierFor(entry.rank);
  const cfg = PODIUM[entry.rank];
  const [a, b] = cfg.range;
  const isFirst = entry.rank === 1;

  // the block rises out of the floor, then the team drops onto it — all scroll-scrubbed
  const blockScale = useTransform(progress, [a, b], [0, 1]);
  const teamOpacity = useTransform(progress, [b - 0.12, b], [0, 1]);
  const teamY = useTransform(progress, [b - 0.12, b], [-30, 0]);

  return (
    <motion.div
      {...profileTrigger(openProfile, entry)}
      className="group relative flex min-w-0 flex-1 cursor-pointer flex-col items-center rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
      whileHover={reduceMotion ? undefined : { y: -6 }}
      transition={{ type: 'spring', stiffness: 300, damping: 22 }}
    >
      {/* team */}
      <motion.div
        className="relative z-10 flex w-full flex-col items-center px-1 pb-3 text-center"
        style={reduceMotion ? undefined : { opacity: teamOpacity, y: teamY }}
      >
        {isFirst && (
          <motion.div
            className="mb-1"
            animate={reduceMotion ? undefined : { y: [0, -5, 0], rotate: [0, -4, 0] }}
            transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
          >
            <Crown size={26} style={{ color: GOLD, filter: `drop-shadow(0 0 10px ${GOLD}AA)` }} fill={`${GOLD}55`} />
          </motion.div>
        )}

        <div className="relative">
          <div
            className="absolute -inset-3 rounded-full opacity-60 blur-xl transition-opacity duration-500 group-hover:opacity-100"
            style={{ background: `${tier.color}${isFirst ? '55' : '33'}` }}
          />
          <Crest name={entry.name} logo={entry.logo} logo={entry.logo} size={cfg.crest} tier={tier} spin />
          <span
            className="absolute -bottom-2 left-1/2 flex h-6 w-6 -translate-x-1/2 items-center justify-center rounded-full text-[11px] font-black text-[#0D0D0D]"
            style={{ background: `linear-gradient(135deg, ${tier.color}, ${tier.color}BB)`, boxShadow: `0 0 12px ${tier.color}88` }}
          >
            {entry.rank}
          </span>
        </div>

        <div className="mt-4 w-full truncate text-xs font-semibold text-white sm:text-sm">{entry.name}</div>
        <div className="mt-1 flex items-baseline gap-1 text-sm font-bold tabular-nums sm:text-lg" style={{ color: tier.color }}>
          <RollingNumber value={formatXP(entry.points)} />
          <span className="text-[10px] font-semibold tracking-[0.15em] opacity-70">PTS</span>
        </div>
        <div className="mt-1 flex flex-wrap items-center justify-center gap-1.5">
          <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] tabular-nums text-[#A8A8A8]">
            {entry.won}W · {entry.lost}L
          </span>
        </div>
      </motion.div>

      {/* 3D block: lit top face + front face with the big rank numeral */}
      <motion.div
        className={`relative w-full ${cfg.h}`}
        style={{ transformOrigin: '50% 100%', scaleY: reduceMotion ? 1 : blockScale }}
      >
        <div
          className="absolute inset-x-0 -top-3 h-3"
          style={{
            clipPath: 'polygon(7% 0, 93% 0, 100% 100%, 0 100%)',
            background: `linear-gradient(180deg, ${tier.color}66, ${tier.color}33)`,
          }}
        />
        <div
          className="relative h-full overflow-hidden rounded-b-md border-x border-b"
          style={{
            borderColor: `${tier.color}33`,
            background: `linear-gradient(180deg, ${tier.color}2E, #121212 55%, #0B0B0B)`,
            boxShadow: `inset 0 1px 0 ${tier.color}66`,
          }}
        >
          <div
            className="absolute inset-0 opacity-60"
            style={{
              backgroundImage:
                'repeating-linear-gradient(135deg, rgba(255,255,255,0.03) 0px, rgba(255,255,255,0.03) 1px, transparent 1px, transparent 9px)',
            }}
          />
          <span
            className="absolute inset-x-0 top-2 select-none text-center font-black leading-none"
            style={{
              fontSize: isFirst ? '4.2rem' : '3.2rem',
              color: 'transparent',
              WebkitTextStroke: `1.5px ${tier.color}AA`,
            }}
          >
            {entry.rank}
          </span>
          {/* sheen sweep on hover */}
          <span
            className="absolute inset-0 -translate-x-full transition-transform duration-700 group-hover:translate-x-full"
            style={{ background: `linear-gradient(115deg, transparent 35%, ${tier.color}30 50%, transparent 65%)` }}
          />
        </div>
      </motion.div>
    </motion.div>
  );
};

const Podium = ({ entries }) => {
  const reduceMotion = useReducedMotion();
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.95', 'start 0.4'] });
  const progress = useSpring(scrollYProgress, SCRUB);
  const byRank = Object.fromEntries(entries.map((e) => [e.rank, e]));

  return (
    <div ref={ref} className="relative mx-auto max-w-3xl pt-6">
      {/* spotlight on the champion */}
      <motion.div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-0 h-full w-[46%] -translate-x-1/2"
        style={{
          clipPath: 'polygon(38% 0, 62% 0, 100% 100%, 0 100%)',
          background: `linear-gradient(180deg, ${GOLD}2E, ${GOLD}0A 60%, transparent)`,
        }}
        animate={reduceMotion ? undefined : { opacity: [0.6, 1, 0.6] }}
        transition={{ duration: 3.5, repeat: Infinity, ease: 'easeInOut' }}
      />
      {/* rising gold sparks behind #1 */}
      {!reduceMotion &&
        [0, 1, 2, 3, 4, 5].map((i) => (
          <motion.span
            key={i}
            aria-hidden
            className="pointer-events-none absolute bottom-24 h-1 w-1 rounded-full"
            style={{ left: `${44 + i * 2.4}%`, background: GOLD, boxShadow: `0 0 6px ${GOLD}` }}
            animate={{ y: [0, -140], opacity: [0, 1, 0] }}
            transition={{ duration: 3 + (i % 3), repeat: Infinity, delay: i * 0.55, ease: 'easeOut' }}
          />
        ))}

      <div className="relative flex items-end gap-2 sm:gap-4">
        {[2, 1, 3].map((rank) => byRank[rank] && <PodiumColumn key={rank} entry={byRank[rank]} progress={progress} />)}
      </div>

      {/* reflective floor */}
      <div className="h-px w-full bg-gradient-to-r from-transparent via-[#D4AF37]/60 to-transparent" />
      <div className="h-6 w-full bg-gradient-to-b from-[#D4AF37]/10 to-transparent" />
    </div>
  );
};

/* ---------------- Standings rows ---------------- */

const STANDINGS_COLS = '64px minmax(0,1.6fr) minmax(180px,1.2fr) 110px 80px 90px';

const StandingRow = ({ entry, maxXP, i }) => {
  const reduceMotion = useReducedMotion();
  const openProfile = useOpenProfile();
  const value = parseXP(entry.xp);
  const gap = maxXP - value;

  return (
    <motion.div
      layout={!reduceMotion}
      initial={reduceMotion ? false : { opacity: 0, x: -24, rotateX: -12 }}
      animate={{ opacity: 1, x: 0, rotateX: 0 }}
      exit={{ opacity: 0, x: 24, transition: { duration: 0.2 } }}
      transition={{ duration: 0.5, delay: i * 0.05, ease: EASE }}
      whileHover={reduceMotion ? undefined : { y: -2 }}
      style={{ transformPerspective: 900 }}
      {...profileTrigger(openProfile, entry)}
      className="group relative cursor-pointer overflow-hidden rounded-2xl border border-white/[0.06] bg-[#111111] outline-none transition-colors duration-300 hover:border-[#E50914]/30 hover:bg-[#151515] focus-visible:ring-2 focus-visible:ring-[#E50914]"
    >
      {/* red accent bar grows on hover */}
      <span className="absolute inset-y-2 left-0 w-[3px] origin-center scale-y-0 rounded-r-full bg-gradient-to-b from-[#E50914] to-[#D4AF37] transition-transform duration-300 group-hover:scale-y-100" />
      {/* hover glow */}
      <span className="pointer-events-none absolute -left-10 top-1/2 h-24 w-40 -translate-y-1/2 rounded-full bg-[#E50914]/0 blur-2xl transition-colors duration-500 group-hover:bg-[#E50914]/15" />

      {/* desktop */}
      <div className="relative hidden items-center gap-4 px-5 py-3.5 md:grid" style={{ gridTemplateColumns: STANDINGS_COLS }}>
        <span
          className="text-2xl font-black tabular-nums leading-none transition-colors duration-300"
          style={{ color: 'transparent', WebkitTextStroke: '1px rgba(255,255,255,0.35)' }}
        >
          {String(entry.rank).padStart(2, '0')}
        </span>

        <div className="flex min-w-0 items-center gap-3">
          <Crest name={entry.name} logo={entry.logo} size={38} />
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-white">{entry.name}</div>
            <div className="text-[11px] tabular-nums text-[#7A7A7A]">{entry.played} played</div>
          </div>
        </div>

        <div className="min-w-0">
          <div className="text-sm font-semibold tabular-nums text-white">{formatXP(entry.points)} PTS</div>
          <XPBar xp={entry.xp} max={maxXP} />
        </div>

        <div className="text-xs tabular-nums text-[#7A7A7A]">
          <span className="text-[#A8A8A8]">−{formatXP(gap)}</span>
          <div className="text-[10px] uppercase tracking-[0.2em]">to #1</div>
        </div>

        <div className="flex items-center gap-1.5 text-sm tabular-nums text-[#CFCFCF]">
          <Medal size={14} style={{ color: GOLD }} />
          {entry.won}
        </div>

        <div className="text-right text-sm tabular-nums text-[#8E8E8E]">{entry.lost}</div>
      </div>

      {/* mobile */}
      <div className="relative flex items-center gap-3 px-3.5 py-3 md:hidden">
        <span className="w-6 text-center text-lg font-black tabular-nums" style={{ color: 'transparent', WebkitTextStroke: '1px rgba(255,255,255,0.35)' }}>
          {entry.rank}
        </span>
        <Crest name={entry.name} logo={entry.logo} size={34} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-sm font-semibold text-white">{entry.name}</span>
            <span className="shrink-0 text-xs font-semibold tabular-nums text-white">{formatXP(entry.points)} PTS</span>
          </div>
          <div className="mt-1 flex items-center justify-between text-[11px] tabular-nums text-[#7A7A7A]">
            <span>{entry.played} played</span>
            <span className="flex items-center gap-1">
              <Medal size={11} style={{ color: GOLD }} /> {entry.won}W · {entry.lost}L
            </span>
          </div>
          <XPBar xp={entry.xp} max={maxXP} />
        </div>
      </div>
    </motion.div>
  );
};

const LEADERBOARD_ROWS_PREVIEW = 4;

const formatUpdated = (iso) => {
  if (!iso) return 'Current season';
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? 'Current season'
    : `Updated ${d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`;
};

const HakiLeaderboard = ({ entries = [], status = 'loading', updatedAt = null }) => {
  const reduceMotion = useReducedMotion();
  const [expanded, setExpanded] = useState(false);
  const maxXP = entries.length ? Math.max(...entries.map((e) => e.points)) : 0;

  const podium = entries.filter((e) => e.rank <= 3);
  const filtered = entries.filter((e) => e.rank > 3);
  const rows = expanded ? filtered : filtered.slice(0, LEADERBOARD_ROWS_PREVIEW);
  const hiddenCount = filtered.length - rows.length;

  return (
    <div className="relative overflow-hidden rounded-[20px] border border-white/10 bg-[#0A0A0A]">
      {/* header strip */}
      <div className="flex flex-col gap-3 border-b border-white/10 bg-white/[0.02] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="flex items-center gap-2.5">
          <span className="relative flex h-2 w-2">
            {!reduceMotion && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#E50914] opacity-60" />}
            <span className="relative inline-flex h-2 w-2 rounded-full bg-[#E50914]" />
          </span>
          <span className="text-[11px] font-semibold uppercase tracking-[0.3em] text-white">Live Standings</span>
          <span className="text-[11px] text-[#6E6E6E]">· {formatUpdated(updatedAt)}</span>
        </div>
      </div>

      {status !== 'ready' ? (
        <div className="px-4 py-12 text-center text-sm text-[#7A7A7A]" role="status">
          {status === 'loading' && 'Loading standings…'}
          {status === 'empty' && 'Standings will appear here once the season kicks off.'}
          {status === 'error' && 'Standings are unavailable right now. Please check back soon.'}
        </div>
      ) : (
      <div className="px-3 pb-4 pt-2 sm:px-5 sm:pb-5">
        <Podium entries={podium} />

        {/* column labels */}
        <div
          className="mb-2 mt-2 hidden items-center gap-4 px-5 text-[10px] font-semibold uppercase tracking-[0.28em] text-[#5E5E5E] md:grid"
          style={{ gridTemplateColumns: STANDINGS_COLS }}
        >
          <span>Rank</span>
          <span>Company</span>
          <span>Points</span>
          <span>Gap</span>
          <span>Won</span>
          <span className="text-right">Lost</span>
        </div>

        <motion.div layout={!reduceMotion} className="space-y-2">
          <AnimatePresence mode="popLayout" initial={false}>
            {rows.map((entry, i) => (
              <StandingRow key={entry.rank} entry={entry} maxXP={maxXP} i={i} />
            ))}
          </AnimatePresence>
        </motion.div>

        {(hiddenCount > 0 || expanded) && filtered.length > LEADERBOARD_ROWS_PREVIEW && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] py-2.5 text-xs font-medium text-[#A8A8A8] transition-colors hover:border-[#D4AF37]/40 hover:text-white"
          >
            {expanded ? 'Show Less' : `View Full Leaderboard · ${hiddenCount} more`}
            <motion.span animate={{ rotate: expanded ? 180 : 0 }} transition={{ duration: 0.3 }} className="inline-flex">
              <ChevronDown size={14} />
            </motion.span>
          </button>
        )}
      </div>
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/*  Team profile — big 3D overlay opened from "View Profile", the      */
/*  podium, or any standings row. Built only from the live portal data */
/*  (rank, played, won, lost, points), so it always matches the table. */
/* ------------------------------------------------------------------ */

const ProfileContext = createContext(() => {});
const useOpenProfile = () => useContext(ProfileContext);

// keyboard + click props that turn any block into an accessible "open profile" control
const profileTrigger = (open, entry) => ({
  role: 'button',
  tabIndex: 0,
  'aria-label': `View ${entry.name} profile`,
  onClick: () => open(entry),
  onKeyDown: (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      open(entry);
    }
  },
});

const placeLabel = (rank) =>
  rank === 1 ? 'Season Leader' : rank === 2 ? 'Runner-up' : rank === 3 ? 'Third Place' : `Rank #${rank}`;

/* win-rate ring — draws itself in */
const WinRing = ({ won, played, color }) => {
  const reduceMotion = useReducedMotion();
  const pct = played > 0 ? Math.round((won / played) * 100) : 0;
  const R = 52;
  const C = 2 * Math.PI * R;
  return (
    <div className="relative h-36 w-36 shrink-0">
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
        <circle cx="60" cy="60" r={R} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="10" />
        <motion.circle
          cx="60"
          cy="60"
          r={R}
          fill="none"
          stroke={color}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={C}
          initial={{ strokeDashoffset: C }}
          animate={{ strokeDashoffset: C * (1 - pct / 100) }}
          transition={{ duration: reduceMotion ? 0 : 1.2, delay: 0.35, ease: EASE }}
          style={{ filter: `drop-shadow(0 0 8px ${color}88)` }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-black tabular-nums text-white">
          <RollingNumber value={`${pct}%`} />
        </span>
        <span className="text-[10px] uppercase tracking-[0.25em] text-[#8E8E8E]">Win rate</span>
      </div>
    </div>
  );
};

const StatTile = ({ label, value, accent, delay }) => {
  const reduceMotion = useReducedMotion();
  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, y: 24, rotateX: -40 }}
      animate={{ opacity: 1, y: 0, rotateX: 0 }}
      transition={{ duration: 0.6, delay, ease: EASE }}
      style={{ transformPerspective: 700, transformOrigin: '50% 100%' }}
      className="relative overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] p-4"
    >
      <span className="absolute inset-x-4 top-0 h-px" style={{ background: `linear-gradient(90deg, transparent, ${accent}, transparent)` }} />
      <div className="text-3xl font-black tabular-nums text-white sm:text-4xl">
        <RollingNumber value={String(value)} />
      </div>
      <div className="mt-1 text-[10px] font-semibold uppercase tracking-[0.25em] text-[#8E8E8E]">{label}</div>
    </motion.div>
  );
};

const TeamProfileModal = ({ entry, entries, updatedAt, onClose, onSelect }) => {
  const reduceMotion = useReducedMotion();
  const closeRef = useRef(null);
  const lastFocus = useRef(null);

  /* header tilts gently toward the pointer */
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const tiltX = useSpring(useTransform(my, [-0.5, 0.5], [6, -6]), { stiffness: 140, damping: 18 });
  const tiltY = useSpring(useTransform(mx, [-0.5, 0.5], [-8, 8]), { stiffness: 140, damping: 18 });

  const open = !!entry;
  const index = open ? entries.findIndex((e) => e.rank === entry.rank && e.name === entry.name) : -1;
  const prev = index > 0 ? entries[index - 1] : null;
  const next = index >= 0 && index < entries.length - 1 ? entries[index + 1] : null;

  // lock page scroll, close on Esc, browse with ← →, restore focus afterwards
  useEffect(() => {
    if (!open) return undefined;
    lastFocus.current = document.activeElement;
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    const t = setTimeout(() => closeRef.current?.focus(), 50);
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft' && prev) onSelect(prev);
      if (e.key === 'ArrowRight' && next) onSelect(next);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(t);
      document.body.style.overflow = overflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, prev, next, onClose, onSelect]);

  useEffect(() => {
    if (!open && lastFocus.current) lastFocus.current.focus?.();
  }, [open]);

  if (typeof document === 'undefined') return null;

  let body = null;
  if (open) {
    const tier = tierFor(entry.rank);
    const color = tier ? tier.color : RED;
    const leaderPts = entries[0]?.points ?? entry.points;
    const draws = Math.max(0, entry.played - entry.won - entry.lost);
    const gapToLeader = Math.max(0, leaderPts - entry.points);
    const above = prev;
    const below = next;
    const toClimb = above ? Math.max(1, above.points - entry.points + 1) : 0;
    const lead = !above && below ? entry.points - below.points : 0;
    const share = leaderPts > 0 ? Math.max(4, Math.round((entry.points / leaderPts) * 100)) : 0;
    const ladder = entries.slice(Math.max(0, index - 2), Math.min(entries.length, index + 3));

    body = (
      <motion.div
        key="profile-root"
        className="fixed inset-0 z-[1000] flex items-start justify-center overflow-y-auto p-3 sm:items-center sm:p-6"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.25 }}
        role="dialog"
        aria-modal="true"
        aria-label={`${entry.name} — HAKI RANK profile`}
      >
        {/* backdrop */}
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md" onClick={onClose} />

        <motion.div
          className="relative my-auto w-full max-w-5xl"
          style={{ perspective: 1600 }}
          initial={reduceMotion ? false : { y: 60, scale: 0.9, rotateX: -18, opacity: 0 }}
          animate={{ y: 0, scale: 1, rotateX: 0, opacity: 1 }}
          exit={reduceMotion ? { opacity: 0 } : { y: 40, scale: 0.94, rotateX: 12, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 170, damping: 22 }}
        >
          {/* gradient frame */}
          <div className="rounded-[30px] p-px" style={{ background: `linear-gradient(135deg, ${color}AA, rgba(255,255,255,0.06) 45%, ${RED}77)` }}>
            <div className="relative overflow-hidden rounded-[29px] bg-[#0B0B0C]">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={`${entry.rank}-${entry.name}`}
                  initial={reduceMotion ? false : { opacity: 0, rotateY: 14, x: 40 }}
                  animate={{ opacity: 1, rotateY: 0, x: 0 }}
                  exit={reduceMotion ? { opacity: 0 } : { opacity: 0, rotateY: -14, x: -40 }}
                  transition={{ duration: 0.4, ease: EASE }}
                  style={{ transformPerspective: 1400 }}
                  className="grid lg:grid-cols-[0.95fr_1.05fr]"
                >
                  {/* ---------------- hero side ---------------- */}
                  <div
                    className="relative overflow-hidden p-7 sm:p-10"
                    style={{ background: `radial-gradient(120% 90% at 30% 0%, ${color}38, transparent 60%), linear-gradient(180deg, #141414, #0B0B0C)` }}
                    onPointerMove={(e) => {
                      if (reduceMotion) return;
                      const r = e.currentTarget.getBoundingClientRect();
                      mx.set((e.clientX - r.left) / r.width - 0.5);
                      my.set((e.clientY - r.top) / r.height - 0.5);
                    }}
                    onPointerLeave={() => {
                      mx.set(0);
                      my.set(0);
                    }}
                  >
                    {/* giant outlined rank behind everything */}
                    <span
                      aria-hidden
                      className="pointer-events-none absolute -bottom-10 -right-4 select-none font-black leading-none"
                      style={{ fontSize: '15rem', color: 'transparent', WebkitTextStroke: `2px ${color}33` }}
                    >
                      {entry.rank}
                    </span>
                    {/* spotlight sparks for podium teams */}
                    {tier &&
                      !reduceMotion &&
                      [0, 1, 2, 3, 4].map((i) => (
                        <motion.span
                          key={i}
                          aria-hidden
                          className="pointer-events-none absolute bottom-10 h-1 w-1 rounded-full"
                          style={{ left: `${22 + i * 9}%`, background: color, boxShadow: `0 0 8px ${color}` }}
                          animate={{ y: [0, -220], opacity: [0, 1, 0] }}
                          transition={{ duration: 3 + (i % 3), repeat: Infinity, delay: i * 0.6, ease: 'easeOut' }}
                        />
                      ))}

                    <div className="relative flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.3em]" style={{ color }}>
                      <Crown size={13} />
                      HAKI RANK · {placeLabel(entry.rank)}
                    </div>

                    <motion.div
                      className="relative mt-8 flex flex-col items-center text-center sm:items-start sm:text-left"
                      style={{ rotateX: tiltX, rotateY: tiltY, transformStyle: 'preserve-3d' }}
                    >
                      <div className="relative" style={{ transform: 'translateZ(50px)' }}>
                        {entry.rank === 1 && (
                          <motion.div
                            className="absolute -top-9 left-1/2 -translate-x-1/2"
                            animate={reduceMotion ? undefined : { y: [0, -6, 0], rotate: [0, -6, 0] }}
                            transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
                          >
                            <Crown size={34} style={{ color: GOLD, filter: `drop-shadow(0 0 12px ${GOLD})` }} fill={`${GOLD}55`} />
                          </motion.div>
                        )}
                        <div className="absolute -inset-6 rounded-full blur-2xl" style={{ background: `${color}40` }} />
                        <Crest name={entry.name} logo={entry.logo} logo={entry.logo} size={128} tier={tier || { color: RED }} spin />
                        <span
                          className="absolute -bottom-3 left-1/2 flex h-10 w-10 -translate-x-1/2 items-center justify-center rounded-full text-base font-black text-[#0D0D0D]"
                          style={{ background: `linear-gradient(135deg, ${color}, ${color}BB)`, boxShadow: `0 0 18px ${color}AA` }}
                        >
                          {entry.rank}
                        </span>
                      </div>

                      <h3
                        className="mt-9 text-3xl font-black leading-tight text-white sm:text-4xl lg:text-5xl"
                        style={{ transform: 'translateZ(30px)', textShadow: '0 6px 30px rgba(0,0,0,0.6)' }}
                      >
                        {entry.name}
                      </h3>
                      <div className="mt-3 flex flex-wrap items-center justify-center gap-2 sm:justify-start" style={{ transform: 'translateZ(20px)' }}>
                        <span className="rounded-full px-3 py-1 text-xs font-bold text-[#0D0D0D]" style={{ background: color }}>
                          {formatXP(entry.points)} PTS
                        </span>
                        <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs text-[#CFCFCF]">
                          {entry.won}W · {entry.lost}L{draws ? ` · ${draws}D` : ''}
                        </span>
                        <span className="rounded-full border border-white/10 px-3 py-1 text-[11px] text-[#8E8E8E]">{formatUpdated(updatedAt)}</span>
                      </div>
                    </motion.div>

                    {/* points vs the leader */}
                    <div className="relative mt-10">
                      <div className="flex items-end justify-between text-xs">
                        <span className="uppercase tracking-[0.25em] text-[#8E8E8E]">Points vs #1</span>
                        <span className="font-semibold tabular-nums text-white">
                          {entry.rank === 1 ? 'Leading the season' : `−${formatXP(gapToLeader)} behind`}
                        </span>
                      </div>
                      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
                        <motion.div
                          className="h-full rounded-full"
                          style={{ background: `linear-gradient(90deg, ${RED}, ${color})`, boxShadow: `0 0 12px ${color}88` }}
                          initial={{ width: 0 }}
                          animate={{ width: `${share}%` }}
                          transition={{ duration: reduceMotion ? 0 : 1.1, delay: 0.3, ease: EASE }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* ---------------- stats side ---------------- */}
                  <div className="relative p-7 sm:p-10">
                    <div className="grid grid-cols-2 gap-3">
                      <StatTile label="Points" value={formatXP(entry.points)} accent={color} delay={0.1} />
                      <StatTile label="Matches played" value={entry.played} accent={RED} delay={0.16} />
                      <StatTile label="Won" value={entry.won} accent={GREEN} delay={0.22} />
                      <StatTile label="Lost" value={entry.lost} accent="#8E8E8E" delay={0.28} />
                    </div>

                    <div className="mt-6 flex flex-col items-center gap-6 rounded-2xl border border-white/10 bg-white/[0.02] p-5 sm:flex-row">
                      <WinRing won={entry.won} played={entry.played} color={color} />
                      <div className="w-full">
                        <div className="text-[10px] font-semibold uppercase tracking-[0.3em] text-[#E50914]">Next milestone</div>
                        <div className="mt-2 text-xl font-bold text-white">
                          {above ? `Overtake ${above.name}` : 'Hold Rank #1'}
                        </div>
                        <p className="mt-1 text-sm text-[#A8A8A8]">
                          {above
                            ? `${formatXP(toClimb)} more points to climb to #${above.rank}.`
                            : below
                              ? `Leading #2 ${below.name} by ${formatXP(lead)} points.`
                              : 'Top of the table.'}
                        </p>
                      </div>
                    </div>

                    {/* mini ladder — click a neighbour to switch profiles */}
                    <div className="mt-6">
                      <div className="mb-2 text-[10px] font-semibold uppercase tracking-[0.3em] text-[#8E8E8E]">Around them in the table</div>
                      <div className="space-y-1.5">
                        {ladder.map((t) => {
                          const me = t.rank === entry.rank && t.name === entry.name;
                          const tTier = tierFor(t.rank);
                          return (
                            <button
                              key={`${t.rank}-${t.name}`}
                              type="button"
                              disabled={me}
                              onClick={() => onSelect(t)}
                              className="flex w-full items-center gap-3 rounded-xl border px-3 py-2 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[#E50914] disabled:cursor-default"
                              style={{
                                borderColor: me ? `${color}66` : 'rgba(255,255,255,0.06)',
                                background: me ? `linear-gradient(90deg, ${color}22, transparent)` : 'rgba(255,255,255,0.02)',
                              }}
                            >
                              <span className="w-6 text-center text-sm font-black tabular-nums" style={{ color: tTier ? tTier.color : '#8E8E8E' }}>
                                {t.rank}
                              </span>
                              <span className={`min-w-0 flex-1 truncate text-sm ${me ? 'font-semibold text-white' : 'text-[#BDBDBD]'}`}>{t.name}</span>
                              <span className="text-xs tabular-nums text-[#8E8E8E]">{formatXP(t.points)} PTS</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>

              {/* close */}
              <button
                ref={closeRef}
                type="button"
                onClick={onClose}
                aria-label="Close profile"
                className="absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/50 text-white outline-none backdrop-blur-md transition-colors hover:border-[#E50914] hover:bg-[#E50914] focus-visible:ring-2 focus-visible:ring-[#E50914]"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {/* browse teams */}
          <div className="mt-4 flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={!prev}
              onClick={() => prev && onSelect(prev)}
              className="flex items-center gap-2 rounded-full border border-white/15 bg-black/50 px-4 py-2 text-xs font-semibold text-white outline-none backdrop-blur-md transition-colors hover:border-[#D4AF37]/60 focus-visible:ring-2 focus-visible:ring-[#E50914] disabled:opacity-30"
            >
              <ChevronLeft size={15} />
              {prev ? `#${prev.rank} ${prev.name}` : 'Top of the table'}
            </button>
            <span className="hidden text-[10px] uppercase tracking-[0.3em] text-[#6E6E6E] sm:block">← → to browse · Esc to close</span>
            <button
              type="button"
              disabled={!next}
              onClick={() => next && onSelect(next)}
              className="flex items-center gap-2 rounded-full border border-white/15 bg-black/50 px-4 py-2 text-xs font-semibold text-white outline-none backdrop-blur-md transition-colors hover:border-[#D4AF37]/60 focus-visible:ring-2 focus-visible:ring-[#E50914] disabled:opacity-30"
            >
              {next ? `#${next.rank} ${next.name}` : 'End of the table'}
              <ChevronRight size={15} />
            </button>
          </div>
        </motion.div>
      </motion.div>
    );
  }

  // portal: renders at <body>, so the page's 3D/transformed panels can't trap or clip it
  return createPortal(<AnimatePresence>{body}</AnimatePresence>, document.body);
};

/* ------------------------------------------------------------------ */
/*  CTA banner                                                          */
/* ------------------------------------------------------------------ */

const CTABanner = () => {
  const reduceMotion = useReducedMotion();
  const [isHovered, setIsHovered] = useState(false);

  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, y: 40, rotateX: 18 }}
      whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
      viewport={{ once: true, amount: 0.3 }}
      transition={{ duration: 0.9, ease: EASE }}
      style={{ transformPerspective: 1200, transformOrigin: '50% 100%' }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className="relative rounded-[33px] p-px"
    >
      <div
        className="absolute inset-0 rounded-[33px]"
        style={{ background: `linear-gradient(135deg, ${RED}70, rgba(255,255,255,0.06) 45%, ${GOLD}55)` }}
      />
      <div
        className="relative overflow-hidden rounded-[32px] p-8 sm:p-12"
        style={{ background: 'linear-gradient(135deg, rgba(23,7,8,0.92), rgba(10,10,11,0.97) 55%, rgba(26,20,4,0.88))' }}
      >
        <div className="pointer-events-none absolute -right-48 -top-52 h-[30rem] w-[30rem] rounded-full" style={{ background: `radial-gradient(closest-side, ${RED}30, transparent)` }} />
        <div className="pointer-events-none absolute -bottom-44 -left-40 h-[28rem] w-[28rem] rounded-full" style={{ background: `radial-gradient(closest-side, ${GOLD}22, transparent)` }} />
        <motion.div
          className="pointer-events-none absolute -right-8 -top-10"
          animate={reduceMotion ? undefined : { rotate: [0, 6, 0], y: [0, -8, 0] }}
          transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
        >
          <Crown className="text-white/[0.04]" size={240} strokeWidth={0.6} />
        </motion.div>

        <FoilSweep active={isHovered} reduceMotion={reduceMotion} />
        <CornerMark corner="tl" active={isHovered} />
        <CornerMark corner="tr" active={isHovered} />
        <CornerMark corner="bl" active={isHovered} />
        <CornerMark corner="br" active={isHovered} />

        <div className="relative flex flex-col gap-10 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.35em] text-red-600">
              <span className="relative flex h-2 w-2 items-center justify-center">
                <motion.span
                  className="absolute inline-flex h-full w-full rounded-full"
                  style={{ background: RED }}
                  animate={reduceMotion ? {} : { scale: [1, 2.2, 1], opacity: [0.7, 0, 0.7] }}
                  transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
                />
                <span className="relative h-2 w-2 rounded-full" style={{ background: RED }} />
              </span>
              Ready to Climb HAKI RANK?
            </div>
            <AnimatedHeading
              as="h3"
              className="mt-5 text-2xl font-bold leading-tight tracking-tight text-white sm:text-4xl"
              lead="Become a corporate member and turn every month into"
              accent="a shared celebration."
            />
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#C7C7C7] sm:text-base">
              Create a culture of participation, celebration and recognition that lasts all year long.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2.5">
              {['12 monthly experiences', 'Team jerseys included', 'Instant HAKI RANK access'].map((item) => (
                <span key={item} className="inline-flex items-center gap-2 text-xs text-[#C7C7C7]">
                  <span className="h-1 w-1 shrink-0 rounded-full" style={{ background: GOLD }} />
                  {item}
                </span>
              ))}
            </div>
          </div>

          <div className="hidden h-28 w-px shrink-0 bg-gradient-to-b from-transparent via-white/15 to-transparent lg:block" />

          <div className="flex w-full shrink-0 flex-col gap-3 sm:w-auto sm:flex-row lg:w-auto">
            <div className="w-full rounded-xl p-px sm:w-auto" style={{ background: `linear-gradient(135deg, ${GOLD}, ${RED})` }}>
              <motion.button
                whileHover={{ scale: reduceMotion ? 1 : 1.02 }}
                whileTap={{ scale: 0.98 }}
                className="group relative w-full overflow-hidden rounded-[11px] px-7 py-3.5 text-center text-sm font-semibold text-white shadow-[0_10px_30px_rgba(229,9,20,0.35)] sm:w-auto"
                style={{ background: `linear-gradient(135deg, ${RED}, ${RED}CC)` }}
              >
                <span
                  className="absolute inset-0 origin-left scale-x-0 transition-transform duration-300 ease-out group-hover:scale-x-100"
                  style={{ background: `linear-gradient(135deg, ${GOLD}, #B8912B)` }}
                />
                <span className="relative z-10 inline-flex items-center justify-center gap-2 whitespace-nowrap">
                  Become a Corporate Member
                  <ArrowRight size={15} className="transition-transform duration-300 group-hover:translate-x-1" />
                </span>
              </motion.button>
            </div>
            <a
              href={brochurePdf}
              download="HAKIRUSH BROUCHER.pdf"
              className="group inline-flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-white/15 bg-white/[0.04] px-7 py-3.5 text-center text-sm font-semibold text-white backdrop-blur-sm transition-colors hover:border-[#D4AF37]/50 hover:bg-white/[0.08] sm:w-auto"
            >
              <Download size={15} className="text-[#A8A8A8] transition-colors group-hover:text-[#D4AF37]" />
              Download Brochure
            </a>
          </div>
        </div>
      </div>
    </motion.div>
  );
};

/* ------------------------------------------------------------------ */
/*  Panel reveal — big containers rise in with a slight 3D tip          */
/* ------------------------------------------------------------------ */

const PanelReveal = ({ children, className = '', style }) => {
  const reduceMotion = useReducedMotion();
  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, y: 50, rotateX: 10 }}
      whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
      viewport={{ once: true, amount: 0.08 }}
      transition={{ duration: 0.9, ease: EASE }}
      style={{ transformPerspective: 1400, transformOrigin: '50% 0%', ...style }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

/* ------------------------------------------------------------------ */
/*  Section                                                             */
/* ------------------------------------------------------------------ */

const Roadtoglory = () => {
  const reduceMotion = useReducedMotion();
  const monthCols = useResponsiveCols(MONTH_BREAKPOINTS);
  const stepCols = useResponsiveCols(STEP_BREAKPOINTS);
  const monthGridRef = useRef(null);
  const hakiRank = useHakiRank();
  const leader = hakiRank.entries[0]; // profile preview always matches the real #1
  const [profile, setProfile] = useState(null);
  const openProfile = useCallback((entry) => setProfile(entry), []);
  const closeProfile = useCallback(() => setProfile(null), []);

  return (
    <ProfileContext.Provider value={openProfile}>
    <section className="relative overflow-hidden bg-transparent px-4 py-16 text-white md:py-[120px]">
      <div className="section-shell relative mx-auto max-w-7xl space-y-12">
        {/* Header */}
        <div className="grid gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:items-end">
          <div className="max-w-3xl">
            <motion.div
              initial={reduceMotion ? false : { opacity: 0, x: -20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, ease: EASE }}
              className="inline-flex items-center gap-2 rounded-full border border-[#E50914]/25 bg-[#E50914]/10 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.35em] text-[#E50914]"
            >
              <span className="h-2 w-2 rounded-full bg-[#E50914] shadow-[0_0_10px_#E50914]" />
              The Road to Glory
            </motion.div>
            <AnimatedHeading
              className="mt-6 text-3xl font-bold leading-tight tracking-tight sm:text-5xl lg:text-6xl"
              lead="A year of momentum, milestones and"
              accent="unforgettable experiences."
            />
            <ScrollRevealText
              className="mt-4 text-base leading-relaxed sm:text-lg"
              text="Every great workplace is built through consistent engagement, shared experiences and meaningful recognition."
            />
          </div>

          <PanelReveal className="relative grid grid-cols-3 gap-3 rounded-[24px] border border-white/10 bg-white/5 p-4 backdrop-blur-xl">
            <CornerMark corner="tl" active={false} />
            <CornerMark corner="br" active={false} />
            {[
              { value: '12', label: 'Monthly moments' },
              { value: '100%', label: 'Shared participation' },
              { value: '1', label: 'Annual champion' },
            ].map((stat) => (
              <motion.div
                key={stat.label}
                whileHover={reduceMotion ? undefined : { y: -4 }}
                className="rounded-[18px] border border-white/10 bg-[#0D0D0D]/70 p-3 text-center transition-colors hover:border-[#D4AF37]/40 sm:text-left"
              >
                <div className="text-xl font-bold text-white sm:text-2xl">
                  <RollingNumber value={stat.value} />
                </div>
                <div className="mt-1 line-clamp-2 text-xs text-[#A8A8A8]">{stat.label}</div>
              </motion.div>
            ))}
          </PanelReveal>
        </div>

        {/* Timeline */}
        <PanelReveal className="rounded-[32px] border border-white/10 bg-[linear-gradient(135deg,rgba(8,8,8,0.95),rgba(20,20,20,0.9))] p-5 shadow-[0_30px_80px_rgba(0,0,0,0.3)] sm:p-8">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <div className="text-[11px] font-semibold uppercase tracking-[0.35em] text-[#E50914]">Journey Timeline</div>
              <AnimatedHeading
                as="h3"
                className="mt-2 text-2xl font-bold sm:text-4xl"
                lead="A full-year path designed to build stronger teams."
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-[#CFCFCF]">Monthly experiences</span>
              <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-[#CFCFCF]">Recognition moments</span>
            </div>
          </div>

          <YearRail targetRef={monthGridRef} />

          <div ref={monthGridRef} className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            {roadToGloryMonths.map((item, index) => (
              <MonthCard3D key={item.month} item={item} index={index} cols={monthCols} />
            ))}
          </div>
        </PanelReveal>

        {/* Steps */}
        <PanelReveal className="rounded-[28px] border border-white/10 bg-[linear-gradient(135deg,rgba(5,5,5,0.96),rgba(18,18,18,0.9))] p-5 shadow-[0_20px_60px_rgba(0,0,0,0.3)] sm:p-8">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-[0.35em] text-[#E50914]">How the journey unfolds</div>
              <AnimatedHeading
                as="h3"
                className="mt-2 text-xl font-semibold text-white sm:text-3xl"
                lead="A simple path from first join to annual recognition."
              />
            </div>
            <div className="w-fit rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-[#CFCFCF]">
              Built for participation and growth
            </div>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {journeySteps.map((step, index) => (
              <StepCard3D
                key={step.title}
                step={step}
                index={index}
                cols={stepCols}
                isLast={index === journeySteps.length - 1}
              />
            ))}
          </div>
        </PanelReveal>

        {/* HAKI RANK */}
        <PanelReveal className="relative rounded-[33px] p-px">
          <div
            className="absolute inset-0 rounded-[33px]"
            style={{ background: `linear-gradient(135deg, ${GOLD}35, rgba(255,255,255,0.06) 40%, ${RED}25)` }}
          />
          <div className="relative rounded-[32px] bg-[#171717] p-5 shadow-[0_30px_80px_rgba(0,0,0,0.25)] sm:p-10">
            <div className="max-w-3xl">
              <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.35em] text-[#E50914]">
                <Crown size={13} style={{ color: GOLD }} />
                HAKI RANK
              </div>
              <AnimatedHeading className="text-3xl font-bold sm:text-5xl" lead="HAKI" accent="RANK" />
              <p className="mt-4 text-base leading-relaxed text-[#A8A8A8]">
                Recognizing organizations that consistently invest in employee engagement, teamwork, workplace wellness and sporting excellence.
              </p>
            </div>

            <div className="mt-8 grid gap-6">
              {/* Leaderboard */}
              <div className="overflow-hidden rounded-[24px] border border-white/10 bg-[#0D0D0D] p-4 sm:p-6">
                <div className="mb-4 text-xs font-semibold uppercase tracking-[0.3em] text-[#E50914]">Ranking Criteria</div>
                <CriteriaBar />
                <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                  {rankingCriteria.map((item, i) => (
                    <motion.div
                      key={item.label}
                      whileHover={reduceMotion ? undefined : { y: -3 }}
                      className="rounded-[16px] border border-white/10 bg-[#171717] p-3 text-center transition-colors hover:border-white/20 sm:text-left"
                    >
                      <div className="flex items-center justify-center gap-2 text-xl font-bold text-white sm:justify-start">
                        <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: CRITERIA_COLORS[i] }} />
                        <RollingNumber value={item.value} />
                      </div>
                      <div className="mt-1 truncate text-xs text-[#A8A8A8]">{item.label}</div>
                    </motion.div>
                  ))}
                </div>

                <HakiLeaderboard entries={hakiRank.entries} status={hakiRank.status} updatedAt={hakiRank.updatedAt} />
              </div>

              {/* Side panels */}
              <div className="grid gap-6 lg:grid-cols-2">
                <div className="relative rounded-[24px] border border-white/10 bg-[#0D0D0D] p-5">
                  <div className="mb-4 text-xs font-semibold uppercase tracking-[0.3em] text-[#E50914]">Company Profile Preview</div>
                  {leader ? (
                  <>
                  <motion.div
                    {...profileTrigger(openProfile, leader)}
                    whileHover={reduceMotion ? undefined : { scale: 1.015 }}
                    className="relative flex cursor-pointer items-center gap-4 overflow-hidden rounded-[16px] border p-4 outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
                    style={{ borderColor: `${GOLD}40`, background: `linear-gradient(135deg, ${GOLD}12, #171717)` }}
                  >
                    <Crest name={leader.name} logo={leader.logo} size={48} tier={{ color: GOLD }} />
                    <div>
                      <div className="flex items-center gap-1.5 text-base font-semibold text-white">
                        <Crown size={14} style={{ color: GOLD }} />
                        {leader.name}
                      </div>
                      <div className="text-xs text-[#A8A8A8]">
                        Rank #{leader.rank} • {formatXP(leader.points)} PTS
                      </div>
                    </div>
                  </motion.div>
                  <div className="mt-4 space-y-2.5 text-xs text-[#A8A8A8] sm:text-sm">
                    {[
                      ['Matches Played', leader.played],
                      ['Won', leader.won],
                      ['Lost', leader.lost],
                      ['Points', formatXP(leader.points)],
                      ['Next Milestone', 'Hold Rank #1'],
                    ].map(([k, v]) => (
                      <div key={k} className="flex items-center justify-between border-b border-white/[0.04] pb-2 last:border-0 last:pb-0">
                        <span>{k}</span>
                        <span className="text-white">{v}</span>
                      </div>
                    ))}
                  </div>
                  </>
                  ) : (
                    <div className="rounded-[16px] border border-white/10 bg-[#171717] p-6 text-center text-sm text-[#7A7A7A]">
                      {hakiRank.status === 'loading' ? 'Loading…' : 'The season leader will appear here.'}
                    </div>
                  )}
                  <button
                    type="button"
                    disabled={!leader}
                    onClick={() => leader && openProfile(leader)}
                    className="group relative mt-5 flex w-full items-center justify-center gap-2 overflow-hidden rounded-xl py-3 text-sm font-semibold text-white shadow-[0_10px_26px_-10px_rgba(229,9,20,0.7)] outline-none transition-transform duration-300 hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-[#D4AF37] disabled:cursor-not-allowed disabled:opacity-50"
                    style={{ background: `linear-gradient(135deg, ${RED}, #A3060E)` }}
                  >
                    <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
                    <span className="relative">View Full Profile</span>
                    <ArrowRight size={16} className="relative transition-transform duration-300 group-hover:translate-x-1" />
                  </button>
                </div>

                <div className="rounded-[24px] border border-white/10 bg-[#0D0D0D] p-5">
                  <div className="mb-4 text-xs font-semibold uppercase tracking-[0.3em] text-[#E50914]">Achievement Badges</div>
                  <div className="flex flex-wrap gap-1.5">
                    {badges.map((badge, i) => {
                      const isLegend = badge === 'Legend';
                      return (
                        <motion.span
                          key={badge}
                          initial={reduceMotion ? false : { opacity: 0, scale: 0.7 }}
                          whileInView={{ opacity: 1, scale: 1 }}
                          viewport={{ once: true }}
                          transition={{ duration: 0.35, delay: i * 0.04, ease: EASE }}
                          whileHover={reduceMotion ? undefined : { y: -2 }}
                          className="relative cursor-default overflow-hidden rounded-full border px-2.5 py-1.5 text-[11px]"
                          style={
                            isLegend
                              ? { borderColor: `${GOLD}60`, color: GOLD, background: `${GOLD}14` }
                              : { borderColor: 'rgba(255,255,255,0.1)', color: '#A8A8A8', background: '#171717' }
                          }
                        >
                          {isLegend && !reduceMotion && (
                            <motion.span
                              className="absolute inset-0"
                              style={{ background: `linear-gradient(115deg, transparent 35%, ${GOLD}55 50%, transparent 65%)` }}
                              animate={{ x: ['-120%', '120%'] }}
                              transition={{ duration: 1.8, repeat: Infinity, repeatDelay: 2.2, ease: 'easeInOut' }}
                            />
                          )}
                          <span className="relative">{badge}</span>
                        </motion.span>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* System info */}
            <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_0.85fr]">
              <div className="rounded-[24px] border border-white/10 bg-[#0D0D0D] p-5">
                <div className="text-xs font-semibold uppercase tracking-[0.3em] text-[#E50914]">XP System</div>
                <p className="mt-2 text-xs leading-relaxed text-[#A8A8A8] sm:text-sm">
                  XP is backend configurable and awarded across participation, victories, fair play, and registration.
                </p>
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {xpRules.map((rule) => (
                    <span
                      key={rule}
                      className="rounded-full border border-white/10 bg-[#171717] px-2.5 py-1.5 text-[11px] text-white transition-colors hover:border-[#E50914]/40"
                    >
                      {rule}
                    </span>
                  ))}
                </div>
              </div>

              <div className="rounded-[24px] border border-[#E50914]/20 bg-[#171717] p-5">
                <div className="mb-3 text-xs font-semibold uppercase tracking-[0.3em] text-[#E50914]">Why HAKI RANK Matters</div>
                <p className="text-xs leading-relaxed text-[#A8A8A8] sm:text-sm">
                  Unlike traditional single-elimination formats, HAKI RANK celebrates organizations that consistently invest in their teams all year round.
                </p>
                <div className="mt-4 rounded-[18px] border border-white/10 bg-[#0D0D0D] p-3 text-xs text-[#A8A8A8]">
                  <div className="mb-1 font-semibold text-white">Every XP Represents:</div>
                  <div className="leading-relaxed">Participation • Team Collaboration • Wellness • Consistency</div>
                </div>
              </div>
            </div>
          </div>
        </PanelReveal>

        <CTABanner />
      </div>
    </section>

      <TeamProfileModal
        entry={profile}
        entries={hakiRank.entries}
        updatedAt={hakiRank.updatedAt}
        onClose={closeProfile}
        onSelect={setProfile}
      />
    </ProfileContext.Provider>
  );
};

export default Roadtoglory;