import { memo, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import type { PlaceId } from '../types/rankup';

type Point = [number, number];
type Walkable = 'jobs' | 'inbox' | 'week' | 'history';

interface Layout {
  w: number;
  h: number;
  wall: number;
  rug: [number, number, number, number];
  window: Point | null;
  spot: Record<Walkable, Point>;
  stand: Record<Walkable, Point>;
  label: Record<Walkable, Point>;
  finder: Point;
  scorer: Point;
  start: Point;
  plants: Point[];
  cooler: Point;
}

const WIDE: Layout = {
  w: 640, h: 400, wall: 136, rug: [190, 206, 260, 130], window: [320, 24],
  spot: { jobs: [116, 30], week: [526, 32], inbox: [320, 318], history: [590, 262] },
  stand: { jobs: [116, 196], week: [526, 196], inbox: [235, 322], history: [528, 290] },
  label: { jobs: [116, 132], week: [526, 130], inbox: [320, 340], history: [590, 284] },
  finder: [190, 232], scorer: [450, 232], start: [320, 232],
  plants: [[24, 170], [236, 164], [404, 164]], cooler: [40, 330],
};

const TALL: Layout = {
  w: 360, h: 560, wall: 138, rug: [60, 290, 240, 130], window: null,
  spot: { jobs: [92, 34], week: [284, 36], inbox: [180, 430], history: [318, 366] },
  stand: { jobs: [92, 196], week: [284, 196], inbox: [82, 436], history: [262, 380] },
  label: { jobs: [92, 134], week: [284, 132], inbox: [180, 452], history: [318, 389] },
  finder: [92, 250], scorer: [262, 250], start: [172, 346],
  plants: [[186, 164], [26, 356]], cooler: [330, 460],
};

const isTall = () => window.innerWidth < window.innerHeight * 0.95;
const at = ([x, y]: Point) => `translate(${x} ${y})`;

function Box({ x, y, w, h, c }: { x: number; y: number; w: number; h: number; c: string }) {
  return <rect x={x} y={y} width={w} height={h} fill={c} />;
}

function Glow({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  return <rect className="place-glow" x={x} y={y} width={w} height={h} />;
}

const BODY = [
  '..HHHHHH..', '.HHHHHHHH.', '.HHSSSSHH.', '.HSESSESH.', '..SSSSSS..', '..SSMMSS..', '..CCCCCC..',
  '.CCCDDCCC.', '.CCCDDCCC.', '.SCCCCCCS.', '..PPPPPP..', '..PP..PP..', '..BB..BB..',
];

const LOOKS: Record<'you' | 'finder' | 'scorer', Record<string, string>> = {
  you: { H: '#1d1a1f', S: '#d79a6b', E: '#1d1a1f', M: '#a85c45', C: '#2f73cf', D: '#fff', P: '#2b3550', B: '#fff' },
  finder: { H: '#7a3b1e', S: '#f0bd92', E: '#1d1a1f', M: '#b5543f', C: '#ff5a5f', D: '#fff2b8', P: '#4a3b52', B: '#2b1a0d' },
  scorer: { H: '#4b4a55', S: '#b97a50', E: '#173b40', M: '#8a4635', C: '#1f8a80', D: '#f7ecd2', P: '#2f3440', B: '#2b1a0d' },
};

/** A small pixel person whose feet are at 0,0. */
export const Person = memo(function Person({ who }: { who: keyof typeof LOOKS }) {
  return (
    <g shapeRendering="crispEdges" transform="translate(-15 -39)">
      {BODY.flatMap((row, y) =>
        [...row].map((cell, x) =>
          cell === '.' ? null : (
            <rect key={`${x}-${y}`} x={x * 3} y={y * 3} width={3.05} height={3.05} fill={LOOKS[who][cell]} />
          ),
        ),
      )}
      {who === 'finder' && <rect x={10.5} y={-3} width={9} height={3} fill={LOOKS.finder.H} />}
      {who === 'scorer' &&
        [8, 17].map((x) => (
          <rect key={x} x={x} y={9} width={5} height={3} fill="none" stroke="#111" strokeWidth={1.4} />
        ))}
    </g>
  );
});

function Desk({ w, children }: { w: number; children: ReactNode }) {
  return (
    <>
      <rect x={-w / 2} y={3} width={w} height={6} fill="#000" opacity={0.13} />
      <Box x={-w / 2} y={-26} w={w} h={10} c="#8a5a2c" />
      <Box x={-w / 2} y={-16} w={w} h={18} c="#6b4426" />
      <Box x={-w / 2 + 6} y={-11} w={w / 2 - 10} h={8} c="#5a381f" />
      {children}
    </>
  );
}

function Monitor({ x }: { x: number }) {
  return (
    <>
      <Box x={x - 3} y={-34} w={6} h={8} c="#39434d" />
      <Box x={x - 17} y={-56} w={34} h={23} c="#39434d" />
      <Box x={x - 13} y={-52} w={26} h={15} c="#4d5a66" />
      <Box x={x - 2} y={-47} w={4} h={4} c="#8fa1ae" />
    </>
  );
}

const Plant = memo(function Plant() {
  return (
    <>
      <Box x={-9} y={-16} w={18} h={16} c="#b5562d" />
      <Box x={-11} y={-19} w={22} h={5} c="#cf6a3b" />
      <Box x={-4} y={-44} w={8} h={26} c="#3f8f55" />
      <Box x={-15} y={-38} w={11} h={14} c="#57ab6a" />
      <Box x={4} y={-42} w={11} h={16} c="#57ab6a" />
      <Box x={-9} y={-52} w={16} h={12} c="#6dc07d" />
    </>
  );
});

/** The view outside follows your computer's clock. */
const OfficeWindow = memo(function OfficeWindow({ night }: { night: boolean }) {
  const heights = [24, 36, 18, 42, 28, 34, 20];
  const stars: Point[] = [[-40, 16], [-12, 22], [18, 14], [-58, 30]];
  return (
    <>
      <Box x={-75} y={0} w={150} h={84} c="#fffdf6" />
      <Box x={-69} y={6} w={138} h={72} c={night ? '#1c2c55' : '#8fd0ff'} />
      {night && stars.map(([x, y]) => <Box key={x} x={x} y={y} w={2} h={2} c="#fff" />)}
      <Box x={41} y={14} w={night ? 12 : 16} h={night ? 12 : 16} c={night ? '#ffeaa6' : '#ffd54a'} />
      {heights.map((h, i) => (
        <g key={i} transform={at([-69 + i * 18, 78 - h])}>
          <Box x={0} y={0} w={18} h={h} c={night ? '#0f1a38' : '#5f9fc9'} />
          <Box x={4} y={6} w={3} h={4} c={night && i % 2 ? '#ffd97a' : '#3f6f96'} />
          <Box x={11} y={12} w={3} h={4} c={night ? '#ffd97a' : '#3f6f96'} />
        </g>
      ))}
      <Box x={-3} y={6} w={6} h={72} c="#fffdf6" />
      <Box x={-79} y={84} w={158} h={6} c="#d9c39a" />
    </>
  );
});

interface OfficeSceneProps {
  /** One entry per new job: true when it scored well. */
  papers: boolean[];
  mailCount: number;
  applied: number;
  goal: number;
  finderBusy: boolean;
  onOpen: (place: PlaceId) => void;
}

export function OfficeScene({ papers, mailCount, applied, goal, finderBusy, onOpen }: OfficeSceneProps) {
  const [tall, setTall] = useState(isTall);
  const layout = tall ? TALL : WIDE;
  const [you, setYou] = useState<Point>(layout.start);
  const [hour, setHour] = useState(() => new Date().getHours());
  const walk = useRef(0);

  useEffect(() => {
    const onResize = () => setTall(isTall());
    const clock = window.setInterval(() => setHour(new Date().getHours()), 60000);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.clearInterval(clock);
      cancelAnimationFrame(walk.current);
    };
  }, []);

  useEffect(() => {
    cancelAnimationFrame(walk.current);
    setYou(layout.start);
  }, [layout]);

  function goTo(place: PlaceId) {
    cancelAnimationFrame(walk.current);
    if (place === 'team') return onOpen(place);
    const to = layout.stand[place];
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (still || (you[0] === to[0] && you[1] === to[1])) {
      setYou(to);
      return onOpen(place);
    }
    const from = you;
    const began = performance.now();
    const step = (now: number) => {
      const k = Math.max(0, Math.min(1, (now - began) / 520));
      const hop = k < 1 ? Math.abs(Math.sin(k * 18)) * 2 : 0;
      setYou([from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k - hop]);
      if (k < 1) walk.current = requestAnimationFrame(step);
      else onOpen(place);
    };
    walk.current = requestAnimationFrame(step);
  }

  function placeProps(place: PlaceId, label: string) {
    return {
      className: 'place',
      role: 'button',
      tabIndex: 0,
      'aria-label': label,
      onClick: () => goTo(place),
      onKeyDown: (e: KeyboardEvent) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          goTo(place);
        }
      },
    };
  }

  const room = useMemo(() => {
    const planks = Array.from({ length: 40 }, (_, i) => layout.wall + i * 22);
    const [rx, ry, rw, rh] = layout.rug;
    return (
      <>
        <Box x={-2000} y={-2000} w={5000} h={2000 + layout.wall} c="#2b7a78" />
        <Box x={-2000} y={layout.wall - 30} w={5000} h={4} c="#1d5a59" />
        <Box x={-2000} y={layout.wall - 26} w={5000} h={26} c="#f3e3c3" />
        <Box x={-2000} y={layout.wall} w={5000} h={3000} c="#c8955a" />
        {planks.map((y) => <Box key={y} x={-2000} y={y} w={5000} h={2} c="#b57f45" />)}
        <Box x={-2000} y={layout.wall} w={5000} h={5} c="#9c6a37" />
        <Box x={rx} y={ry} w={rw} h={rh} c="#1f6f73" />
        <rect x={rx + 6} y={ry + 6} width={rw - 12} height={rh - 12} fill="none" stroke="#f3e3c3" strokeWidth={3} />
      </>
    );
  }, [layout]);

  const seat = (who: 'finder' | 'scorer', spot: Point, label: string, away: boolean) => (
    <g key={who} {...placeProps('team', label)} transform={at(spot)}>
      {!away && (
        <g transform="translate(-16 -14)">
          <g className="person-idle"><Person who={who} /></g>
        </g>
      )}
      <Desk w={84}><Monitor x={20} /></Desk>
      <Glow x={-45} y={-60} w={90} h={66} />
    </g>
  );

  // Things lower on the screen are drawn later, so they stand in front.
  const things: Array<{ y: number; el: ReactNode }> = [
    { y: layout.finder[1], el: seat('finder', layout.finder, 'Finder', finderBusy) },
    { y: layout.scorer[1], el: seat('scorer', layout.scorer, 'Scorer', false) },
    {
      y: layout.spot.inbox[1],
      el: (
        <g key="inbox" {...placeProps('inbox', `Inbox, ${mailCount} waiting`)} transform={at(layout.spot.inbox)}>
          <Desk w={130}>
            <Monitor x={22} />
            <Box x={-54} y={-32} w={36} h={7} c="#39434d" />
            {Array.from({ length: Math.min(mailCount, 5) }, (_, i) => (
              <g key={i}>
                <Box x={-51} y={-38 - i * 5} w={30} h={5} c="#fff" />
                <Box x={-51} y={-34 - i * 5} w={30} h={1} c="#c9bfa8" />
              </g>
            ))}
            <Box x={46} y={-36} w={10} h={11} c="#ff5a5f" />
          </Desk>
          <Glow x={-69} y={-61} w={138} h={66} />
        </g>
      ),
    },
    {
      y: layout.spot.history[1],
      el: (
        <g key="history" {...placeProps('history', 'History')} transform={at(layout.spot.history)}>
          <rect x={-32} y={3} width={64} height={6} fill="#000" opacity={0.13} />
          {[-31, 1].map((x) => (
            <g key={x}>
              <Box x={x} y={-78} w={30} h={80} c="#52727a" />
              {[0, 1, 2].map((i) => (
                <g key={i}>
                  <Box x={x + 3} y={-74 + i * 25} w={24} h={21} c="#7fa0a7" />
                  <Box x={x + 10} y={-66 + i * 25} w={10} h={4} c="#2f474d" />
                </g>
              ))}
            </g>
          ))}
          <Box x={-26} y={-88} w={20} h={10} c="#e3cf9f" />
          <Glow x={-35} y={-92} w={70} h={97} />
        </g>
      ),
    },
    ...layout.plants.map((p, i) => ({ y: p[1], el: <g key={`plant-${i}`} transform={at(p)}><Plant /></g> })),
    {
      y: layout.cooler[1],
      el: (
        <g key="cooler" transform={at(layout.cooler)}>
          <Box x={-11} y={-30} w={22} h={32} c="#dfe8ea" />
          <Box x={-9} y={-54} w={18} h={24} c="#8fd0ff" />
          <Box x={-5} y={-22} w={4} h={5} c="#2f73cf" />
          <Box x={1} y={-22} w={4} h={5} c="#ff5a5f" />
        </g>
      ),
    },
    {
      y: you[1],
      el: (
        <g key="you" transform={at(you)} pointerEvents="none">
          <rect x={-13} y={-3} width={26} height={5} fill="#000" opacity={0.2} />
          <Person who="you" />
        </g>
      ),
    },
  ];
  if (finderBusy) {
    const board: Point = [layout.stand.jobs[0] + 34, layout.stand.jobs[1] - 14];
    things.push({
      y: board[1],
      el: (
        <g key="finder-away" transform={at(board)} pointerEvents="none">
          <g className="person-idle"><Person who="finder" /></g>
        </g>
      ),
    });
  }
  things.sort((a, b) => a.y - b.y);

  const labels: Array<[string, Point]> = [
    ['Jobs', layout.label.jobs],
    ['Week', layout.label.week],
    ['Inbox', layout.label.inbox],
    ['History', layout.label.history],
    ['Finder', [layout.finder[0], layout.finder[1] + 20]],
    ['Scorer', [layout.scorer[0], layout.scorer[1] + 20]],
  ];

  return (
    <svg className="office" viewBox={`0 0 ${layout.w} ${layout.h}`} role="group" aria-label="Your office. Choose a place to open it.">
      {room}
      {layout.window && <g transform={at(layout.window)}><OfficeWindow night={hour < 6 || hour >= 18} /></g>}

      <g {...placeProps('jobs', `Jobs, ${papers.length} new`)} transform={at(layout.spot.jobs)}>
        <Box x={-72} y={0} w={144} h={82} c="#4a2e18" />
        <Box x={-66} y={6} w={132} h={70} c="#c4935a" />
        {papers.slice(0, 10).map((good, i) => (
          <g key={i} transform={at([-56 + (i % 5) * 24, 13 + Math.floor(i / 5) * 31])}>
            <Box x={0} y={0} w={18} h={24} c={good ? '#cdeec2' : '#fffdf6'} />
            <Box x={7} y={-2} w={4} h={4} c="#ff5a5f" />
            <Box x={3} y={7} w={12} h={2} c="#a99a82" />
            <Box x={3} y={12} w={9} h={2} c="#a99a82" />
          </g>
        ))}
        <Glow x={-74} y={-2} w={148} h={86} />
      </g>

      <g {...placeProps('week', `Week, ${applied} of ${goal} applications`)} transform={at(layout.spot.week)}>
        <Box x={-62} y={0} w={124} h={78} c="#7f8c92" />
        <Box x={-57} y={5} w={114} h={68} c="#fff" />
        <Box x={-46} y={13} w={44} h={4} c="#9aa7ad" />
        {Array.from({ length: goal }, (_, i) => (
          <rect
            key={i}
            x={-45 + (i % 5) * 19} y={26 + Math.floor(i / 5) * 20} width={14} height={14}
            fill={i < applied ? '#2f73cf' : '#fff'} stroke={i < applied ? '#2f73cf' : '#9aa7ad'} strokeWidth={2}
          />
        ))}
        <Box x={-20} y={78} w={40} h={4} c="#5d686d" />
        <Glow x={-64} y={-2} w={128} h={82} />
      </g>

      {things.map((thing) => thing.el)}
      {labels.map(([text, [x, y]]) => (
        <text key={text} className="office-label" x={x} y={y}>{text}</text>
      ))}
    </svg>
  );
}
