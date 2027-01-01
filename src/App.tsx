import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { type Level, type Mall } from './data/mall';
import { malls } from './data/malls';
import { promoFor, routerFor } from './lib/route';
import { searchShops } from './lib/search';
import { linkTo, loadCar, loadTheme, readHash, saveCar, saveTheme } from './lib/storage';
import { MallScene, type View } from './map/MallScene';
import { applyThemeToPage, themes, type ThemeId } from './theme';

type Sheet = 'search' | 'car' | 'here' | 'demos' | null;

/** Opens the mall named in the link. A different mall starts the app afresh. */
export function App() {
  const [mall, setMall] = useState(() => readHash(location.hash).mall);
  useEffect(() => {
    const onHash = () => setMall(readHash(location.hash).mall);
    addEventListener('hashchange', onHash);
    return () => removeEventListener('hashchange', onHash);
  }, []);
  return <MallApp key={mall.id} mall={mall} />;
}

function MallApp({ mall }: { mall: Mall }) {
  const { anchorById, levelIds, levelName, namedAnchors, pillarById, shopById } = mall;
  const findRoute = routerFor(mall);
  const [start] = useState(() => readHash(location.hash));
  const [here, setHere] = useState(start.id);
  const [badLink, setBadLink] = useState(start.unknown);
  const [dest, setDest] = useState<string | null>(null);
  const [view, setView] = useState<View>(anchorById.get(start.id)!.level);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [car, setCar] = useState(() => loadCar(mall));
  const [pick, setPick] = useState<string | null>(null);
  const [themeId, setThemeId] = useState<ThemeId>(loadTheme);
  const [stepFree, setStepFree] = useState(false);
  const [allSteps, setAllSteps] = useState(false);
  const [step, setStep] = useState(0);
  /** True while the map is zoomed to the current step rather than the whole route. */
  const [closeUp, setCloseUp] = useState(false);
  /** On a very long plan the map opens close to you; this shows the whole floor instead. */
  const [wholeFloor, setWholeFloor] = useState(false);
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [themesOpen, setThemesOpen] = useState(false);
  const [noMap, setNoMap] = useState(false);

  const mapEl = useRef<HTMLDivElement>(null);
  const labelEl = useRef<HTMLDivElement>(null);
  const topEl = useRef<HTMLElement>(null);
  const dockEl = useRef<HTMLDivElement>(null);
  const scene = useRef<MallScene | null>(null);

  const route = useMemo(() => (dest ? findRoute(here, dest, stepFree) : null), [here, dest, stepFree]);
  const promoShop = promoFor(route);
  const promo = promoShop && !dismissed.includes(promoShop.id) ? promoShop : null;

  const goTo = useCallback((id: string) => {
    const r = findRoute(here, id);
    setDest(id);
    setSheet(null);
    setAllSteps(false);
    setStep(0);
    setCloseUp(false);
    setView(r && r.legs.length > 1 ? 'stack' : anchorById.get(id)!.level);
  }, [here]);

  const acrossFloors = !!route && route.legs.length > 1;
  // With a route, the floors you are on and going to stay solid; the rest turn see-through.
  const solid = useMemo(
    () => (route ? [anchorById.get(here)!.level, route.steps[step].level, route.legs.at(-1)!.level] : null),
    [route, step, here, anchorById]);
  const changeView = (v: View) => { setCloseUp(false); setView(v); };
  const showStep = (i: number) => {
    setStep(i);
    setCloseUp(true);
    setAllSteps(false);
    setView(route!.steps[i].level);
  };
  const endRoute = () => { setDest(null); setView(anchorById.get(here)!.level); };
  /** The whole route, plus the full stores at either end so their names stay in view. */
  const wholeRoute = () => route && [
    ...route.legs.flatMap((l) => l.points),
    ...[here, dest!].flatMap((id) => {
      const p = shopById.get(id);
      return p ? [{ level: p.level, x: p.rect[0], z: p.rect[1] }, { level: p.level, x: p.rect[2], z: p.rect[3] }] : [];
    }),
  ];
  /** For a long plan: the stretch of the chosen floor around you. */
  const nearby = () => {
    if (!mall.nearView || wholeFloor || view === 'stack') return undefined;
    const reach = mall.nearView, edge = mall.footprint.d / 2 - reach, side = Math.max(0, mall.footprint.w / 2 - reach);
    const at = anchorById.get(here)!, half = Math.min(reach, mall.footprint.w / 2);
    const z = Math.min(Math.max(at.z, -edge), edge), x = Math.min(Math.max(at.x, -side), side);
    return [{ level: view, x: x - half, z: z - reach }, { level: view, x: x + half, z: z + reach }];
  };
  const framed = () => (closeUp && route ? route.steps[step].focus : wholeRoute() ?? nearby());

  const framedNow = useRef(framed);
  framedNow.current = framed;
  /** Screen area covered by the bar and panels, so the map is framed in what is left. */
  const insets = () => {
    const top = topEl.current!.offsetHeight, dock = dockEl.current!;
    if (innerWidth >= 700) return { top, bottom: innerHeight <= 480 ? 90 : 40, left: dock.offsetWidth + 10 };
    return { top: top + (view === 'stack' ? 14 : 0), bottom: dock.offsetHeight + (view === 'stack' && !route ? -20 : wholeFloor ? 44 : 28), left: 0 };
  };

  // Tapping something on the map
  const onPick = useRef((_: string) => {});
  onPick.current = (id) => {
    if (id.startsWith('level:')) changeView(id.slice(6) as Level);
    else if (shopById.has(id)) goTo(id);
    else if (pillarById.has(id)) {
      if (id === car) goTo(id);
      else { setPick(id); setSheet('car'); }
    }
  };

  useEffect(() => {
    try {
      scene.current = new MallScene(mall, mapEl.current!, labelEl.current!, (id) => onPick.current(id));
    } catch {
      setNoMap(true); // no 3D graphics on this device: search and written steps still work
      return;
    }
    document.fonts?.addEventListener('loadingdone', () => scene.current?.remeasure());
    return () => { scene.current?.dispose(); scene.current = null; };
  }, []);

  useEffect(() => {
    applyThemeToPage(themes[themeId]);
    saveTheme(themeId);
    scene.current?.setTheme(themes[themeId]);
  }, [themeId]);

  useEffect(() => { scene.current?.setView(view, solid); }, [view, solid]);
  useEffect(() => {
    scene.current?.setOverlay({ here, dest, route, car, promo: promo?.id ?? null });
  }, [here, dest, route, car, promo]);

  // Re-frame whenever the content changes, after measuring what the panels cover.
  useEffect(() => {
    const s = scene.current;
    if (!s) return;
    s.setInsets(insets());
    s.frame(framed());
  }, [view, route, allSteps, promo, themeId, themesOpen, step, closeUp, here, wholeFloor]);

  useEffect(() => {
    let w = innerWidth;
    const onResize = () => {
      if (innerWidth === w) return; // only the browser bar moved
      w = innerWidth;
      scene.current?.setInsets(insets());
      scene.current?.frame(framedNow.current(), false);
    };
    addEventListener('resize', onResize);
    return () => removeEventListener('resize', onResize);
  }, []);

  // Links such as #/at/atrium
  useEffect(() => {
    const onHash = () => {
      const r = readHash(location.hash);
      if (r.mall !== mall) return;
      setHere(r.id);
      setBadLink(r.unknown);
      setDest(null);
      setView(anchorById.get(r.id)!.level);
    };
    addEventListener('hashchange', onHash);
    return () => removeEventListener('hashchange', onHash);
  }, []);

  const openCar = () => { setPick(here.startsWith('pillar-') ? here : null); setSheet('car'); };
  const hereName = anchorById.get(here)!.name;

  return (
    <div className="app">
      <div ref={mapEl} className="map" role="img" aria-label="3D map of the mall. Use search for a text list of stores and written directions." />
      <div ref={labelEl} className="labels" aria-hidden="true" />
      {noMap && <p className="no-map">This device can’t show the 3D map. Search and written directions still work.</p>}

      <header ref={topEl} className="top">
        <div className="top-row">
          <button className="mall-button" aria-haspopup="dialog" onClick={() => setSheet('demos')}>
            <span className="soft">Demo {malls.indexOf(mall) + 1} of {malls.length}</span>
            <h1>{mall.name}<Icon name="down" /></h1>
          </button>
          <button className="theme-button" aria-expanded={themesOpen} onClick={() => setThemesOpen(!themesOpen)}>
            {themesOpen ? 'Done' : <><span className="soft">Theme</span> {themes[themeId].label}</>}
          </button>
        </div>
        {themesOpen && (
          <div className="segment themes" role="group" aria-label="Theme">
            {(Object.keys(themes) as ThemeId[]).map((t) => (
              <button key={t} aria-pressed={t === themeId} onClick={() => setThemeId(t)}>{themes[t].label}</button>
            ))}
          </div>
        )}
      </header>

      <div ref={dockEl} className="dock">
        <div className="tools">
          <p className="floor-name" aria-live="polite">{view !== 'stack' ? levelName(view) : acrossFloors ? 'Your route' : 'All floors'}</p>
          <div className="camera" role="group" aria-label="Map controls">
            <IconButton label="Rotate map" icon="rotate" onClick={() => scene.current?.rotate()} />
            <IconButton label="Zoom out" icon="minus" onClick={() => scene.current?.zoom(1.35)} />
            <IconButton label="Zoom in" icon="plus" onClick={() => scene.current?.zoom(1 / 1.35)} />
            <IconButton label={mall.nearView && !route && view !== 'stack' && wholeFloor ? 'Zoom to where I am' : 'Fit map to screen'} icon={mall.nearView && !route && view !== 'stack' && wholeFloor ? 'locate' : 'fit'} onClick={() => {
              setCloseUp(false);
              if (mall.nearView && !route && view !== 'stack') setWholeFloor(!wholeFloor);
              scene.current?.frame(wholeRoute() ?? nearby());
            }} />
          </div>
        </div>
        <div className="segment levels" role="group" aria-label="Floor">
          {[...levelIds].reverse().map((l) => (
            <button key={l} aria-label={levelName(l)} aria-pressed={l === view} onClick={() => changeView(l)}
              className={route?.legs.some((g) => g.level === l) ? 'on-route' : undefined}>{mall.levelShort(l)}</button>
          ))}
          <button aria-label="All floors" aria-pressed={view === 'stack'} onClick={() => changeView('stack')}>
            {acrossFloors ? 'Route' : 'All'}
          </button>
        </div>

        {promo && !allSteps && (
          <aside className="promo" aria-label={`Promotion from ${promo.name}`}>
            <div>
              <p className="tag">Promotion</p>
              <p><strong>{promo.name}</strong><span className="roomy">, on your way</span></p>
              <p>{promo.promo}</p>
            </div>
            <IconButton label="Dismiss promotion" icon="close" onClick={() => setDismissed([...dismissed, promo.id])} />
          </aside>
        )}

        {dest && route ? (
          <section className="panel" aria-label="Directions">
            <div className="panel-head">
              <div>
                <h2>{dest === car ? `My car, pillar ${pillarById.get(dest)!.label}` : anchorById.get(dest)!.name}</h2>
                <p className="soft">
                  {route.metres === 0 ? `You are at ${hereName}` : <>{route.minutes} min, {route.metres} m<span className="roomy"> from {hereName}</span></>}
                </p>
              </div>
              <IconButton label="End route" icon="close" onClick={endRoute} />
            </div>
            {route.steps.length === 0 ? <p className="arrived">You’re already here.</p> : (
              <>
                <ol className="steps">
                  {route.steps.map((s, i) => (allSteps || i === step) && (
                    <li key={i}>
                      <button aria-current={i === step ? 'step' : undefined} onClick={() => showStep(i)}><span className="step-icon"><Icon name={s.kind} /></span>{s.text}</button>
                    </li>
                  ))}
                </ol>
                {allSteps && route.legs.length > 1 && (
                  <label className="check">
                    <input type="checkbox" checked={stepFree} onChange={(e) => { setStepFree(e.target.checked); setStep(0); setCloseUp(false); }} />
                    Step-free: use the lift only
                  </label>
                )}
                {allSteps ? (
                  <button className="button" onClick={() => setAllSteps(false)}>Hide steps</button>
                ) : (
                  <div className="pair">
                    <button className="button" onClick={() => setAllSteps(true)}>All {route.steps.length} steps</button>
                    {step < route.steps.length - 1
                      ? <button className="button primary" onClick={() => showStep(step + 1)}>Next step</button>
                      : <button className="button primary" onClick={endRoute}>Finish</button>}
                  </div>
                )}
              </>
            )}
          </section>
        ) : (
          <section className="panel" aria-label="Start">
            {badLink && <p className="notice" role="status">That link points to a place we don’t know, so we’ve started you at {anchorById.get(mall.start)!.name}.</p>}
            <button className="here-row" onClick={() => setSheet('here')}>
              <span><span className="soft">You are here</span><strong>{hereName}</strong></span>
              <span className="link">Change</span>
            </button>
            <div className="pair">
              <button className="button primary" onClick={() => setSheet('search')}><Icon name="search" />Find a store</button>
              <button className="button" onClick={openCar}><Icon name="car" />Find my car</button>
            </div>
          </section>
        )}
      </div>

      {sheet === 'search' && <SearchSheet mall={mall} onClose={() => setSheet(null)} onChoose={goTo} />}
      {sheet === 'car' && (
        <CarSheet
          mall={mall} car={car} pick={pick} setPick={setPick}
          onSave={(id) => { setCar(id); saveCar(mall, id); setPick(null); if (dest && dest === car) setDest(null); }}
          onRoute={goTo} onClose={() => setSheet(null)}
        />
      )}
      {sheet === 'here' && (
        <SheetFrame title="Where are you?" onClose={() => setSheet(null)} tall>
          <p className="soft pad">In the real mall, scanning a QR code on a sign would set this for you.</p>
          <ul className="list scroll">
            {namedAnchors.map((a) => (
              <li key={a.id}>
                <button aria-current={a.id === here} onClick={() => { location.hash = linkTo(mall, a.id); setSheet(null); }}>
                  <strong>{a.name}</strong><span className="soft">{a.id === here ? 'You are here' : levelName(a.level)}</span>
                </button>
              </li>
            ))}
          </ul>
        </SheetFrame>
      )}
      {sheet === 'demos' && (
        <SheetFrame title="Choose a demo" onClose={() => setSheet(null)}>
          <ul className="list">
            {malls.map((m, i) => (
              <li key={m.id}>
                <button aria-current={m === mall} onClick={() => { setSheet(null); if (m !== mall) location.hash = linkTo(m); }}>
                  <strong>{i + 1}. {m.name}</strong><span className="soft">{m.about}</span>
                </button>
              </li>
            ))}
          </ul>
        </SheetFrame>
      )}
    </div>
  );
}

function SheetFrame({ title, onClose, children, tall }: { title: string; onClose: () => void; children: ReactNode; tall?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog
      ref={ref} className={tall ? 'sheet tall' : 'sheet'} aria-label={title}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}
    >
      <div className="sheet-body">
        <div className="panel-head"><h2>{title}</h2><IconButton label="Close" icon="close" onClick={onClose} /></div>
        {children}
      </div>
    </dialog>
  );
}

function SearchSheet({ mall, onClose, onChoose }: { mall: Mall; onClose: () => void; onChoose: (id: string) => void }) {
  const [q, setQ] = useState('');
  const results = searchShops(mall.shops, q);
  return (
    <SheetFrame title="Find a store" onClose={onClose} tall>
      <form onSubmit={(e) => { e.preventDefault(); if (q.trim() && results[0]) onChoose(results[0].id); }}>
        <input
          type="search" autoFocus value={q} onChange={(e) => setQ(e.target.value)} enterKeyHint="go"
          placeholder="Name, or what you need" aria-label="Search stores" autoComplete="off" autoCorrect="off"
        />
      </form>
      {results.length ? (
        <ul className="list scroll">
          {results.map((p) => (
            <li key={p.id}>
              <button onClick={() => onChoose(p.id)}>
                <strong>{p.name}</strong><span className="soft">{p.sells}, {mall.levelName(p.level)}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : <p className="pad" role="status">No store matches “{q}”. Try “shoes”, “coffee” or “gifts”.</p>}
    </SheetFrame>
  );
}

function CarSheet({ mall, car, pick, setPick, onSave, onRoute, onClose }: {
  mall: Mall; car: string | null; pick: string | null; setPick: (id: string | null) => void;
  onSave: (id: string | null) => void; onRoute: (id: string) => void; onClose: () => void;
}) {
  const { pillarById, pillars, zones, levelName } = mall;
  const floors = mall.levelIds.filter(mall.isParking);
  const [changing, setChanging] = useState(false);
  const [zone, setZone] = useState(pillarById.get(pick ?? car ?? '')?.zone ?? zones[0].id);
  const level = zones.find((z) => z.id === zone)!.level;

  if (car && !changing && (!pick || pick === car)) {
    const p = pillarById.get(car)!;
    return (
      <SheetFrame title="Find my car" onClose={onClose}>
        <div className="saved">
          <span className="plate" style={{ background: `var(--zone-${p.colour})` }}>{p.label}</span>
          <p><strong>Your car is at pillar {p.label}</strong><br /><span className="soft">Zone {p.zone}, {levelName(p.level)}. Saved on this phone.</span></p>
        </div>
        <button className="button primary" onClick={() => onRoute(car)}>Show the way to my car</button>
        <div className="pair">
          <button className="button" onClick={() => setChanging(true)}>Change pillar</button>
          <button className="button" onClick={() => onSave(null)}>Forget</button>
        </div>
      </SheetFrame>
    );
  }
  const label = pick && pillarById.get(pick)!.label;
  return (
    <SheetFrame title="Where did you park?" onClose={onClose}>
      <p className="soft pad">Choose your floor and zone, then the number on the nearest pillar.</p>
      <div className={floors.length > 3 ? 'grid four' : 'grid'} role="group" aria-label="Parking floor">
        {floors.map((l) => (
          <button key={l} aria-label={levelName(l)} aria-pressed={l === level}
            onClick={() => { if (l !== level) { setZone(zones.find((z) => z.level === l)!.id); setPick(null); } }}>{mall.levelShort(l)}</button>
        ))}
      </div>
      <div className="grid zones" role="group" aria-label="Zone">
        {zones.filter((z) => z.level === level).map((z) => (
          <button key={z.id} aria-pressed={z.id === zone} style={{ background: `var(--zone-${z.colour})` }}
            onClick={() => { setZone(z.id); if (pick && pillarById.get(pick)!.zone !== z.id) setPick(null); }}>{z.id}</button>
        ))}
      </div>
      <div className="grid" role="group" aria-label={`Pillars in zone ${zone}`}>
        {pillars.filter((p) => p.zone === zone).map((p) => (
          <button key={p.id} aria-pressed={p.id === pick} onClick={() => setPick(p.id)}>{p.label}</button>
        ))}
      </div>
      <button className="button primary" disabled={!pick} onClick={() => { onSave(pick); setChanging(false); }}>
        {label ? `Save pillar ${label}` : 'Pick a pillar to save'}
      </button>
    </SheetFrame>
  );
}

function IconButton({ label, icon, onClick }: { label: string; icon: string; onClick: () => void }) {
  return <button className="icon-button" aria-label={label} title={label} onClick={onClick}><Icon name={icon} /></button>;
}

const ICONS: Record<string, string> = {
  down: 'M7 10l5 5 5-5',
  locate: 'M12 3v4M12 17v4M3 12h4M17 12h4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5 20 20',
  car: 'M4 16v-4l2-5h12l2 5v4zM4 12h16M6 16v2M18 16v2M7.5 14h.01M16.5 14h.01',
  close: 'M6 6l12 12M18 6 6 18',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  rotate: 'M19 12a7 7 0 1 1-2.5-5.4M17 3v4h-4',
  fit: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  walk: 'M12 20V4M6 10l6-6 6 6',
  left: 'M18 20v-7a4 4 0 0 0-4-4H5M10 4 5 9l5 5',
  right: 'M6 20v-7a4 4 0 0 1 4-4h9M14 4l5 5-5 5',
  escalator: 'M3 19h5L17 7h4M8 12V6M6 8l2-2 2 2',
  lift: 'M5 3h14v18H5zM9 10l3-3 3 3M9 14l3 3 3-3',
  arrive: 'M12 21s7-6.2 7-11.5a7 7 0 1 0-14 0C5 14.8 12 21 12 21zM12 7.5v4M10 9.5h4',
};
function Icon({ name }: { name: string }) {
  return <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[name]} /></svg>;
}
