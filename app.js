// MusicFest Guide: the world list, calendar, map and archive views of FilmFest Guide, for music festivals.
const byId = id => document.getElementById(id);
const search = byId('search');
const facet = byId('facet');
const kind = byId('kind');
const [country, state, city] = ['country', 'state', 'city'].map(byId);
const detail = byId('detail');
const content = byId('detail-content');
const results = byId('results');

const homeTabs = { overview: 'Overview', now: 'On now', numbers: 'Numbers', notable: 'Notable festivals', data: 'Data' };
const viewTabs = { festivals: 'Festivals', calendar: 'Calendar', map: 'Map', past: 'No longer held' };
const listViews = ['festivals', 'past'];
// Kinds of music shown first in the strip; the rest follow by size.
const FEATURED = ['Classical', 'Jazz and blues', 'Folk and traditional', 'Indian classical', 'Opera', 'Choral and sacred', 'World music'];
const UNTYPED = 'No type recorded';

const cityOf = record => (record.city !== record.state ? record.city : '');
const unique = values => [...new Set(values)];
const placeOf = record => unique([record.city, record.state, record.country].filter(Boolean)).join(', ');
const statusOf = record => (['defunct', 'hiatus'].includes(record.status) ? record.status : 'active');
const isHeld = record => !['defunct', 'hiatus'].includes(record.status);
const statusText = record => ({ defunct: `No longer held${record.ended ? ` (ended ${record.ended})` : ''}`, hiatus: `On hiatus${record.ended ? ` since ${record.ended}` : ''}` })[statusOf(record)];
const lifespan = record => (record.since && record.ended ? (record.since === record.ended ? String(record.since) : `${record.since}–${record.ended}`) : record.ended ? `ended ${record.ended}` : '');
const normalize = value => String(value).normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
const number = value => value.toLocaleString('en-IN');
const initials = name => name.split(/\s+/).slice(0, 2).map(part => part[0]).join('');
const sentence = text => (text ? text.charAt(0).toUpperCase() + text.slice(1) : '');
let view = 'home';
let homeTab = 'overview';

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}
function button(text, className, action) {
  const node = element('button', text, className);
  node.type = 'button';
  node.addEventListener('click', action);
  return node;
}
function source(url, label) {
  const link = element('a', label, 'source');
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener';
  return link;
}
function options(select, values, defaultLabel) {
  const previous = select.value;
  select.replaceChildren(new Option(defaultLabel, ''), ...values.map(([value, label]) => new Option(label, value)));
  if (values.some(([value]) => String(value) === previous)) select.value = previous;
}
function thumbnail(fallback, photo, className = 'thumbnail') {
  const frame = element('span', fallback, className);
  frame.setAttribute('aria-hidden', 'true');
  if (photo) {
    const img = element('img');
    img.alt = '';
    img.loading = 'lazy';
    img.src = photo.file;
    img.addEventListener('error', () => img.remove(), { once: true });
    frame.append(img);
  }
  return frame;
}
const tally = (records, keysOf) => {
  const counts = new Map();
  for (const record of records) for (const key of keysOf(record)) counts.set(key, (counts.get(key) || 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
};
const panel = (heading, ...children) => {
  const box = element('div', '', 'panel');
  box.append(element('h5', heading), ...children);
  return box;
};

async function start() {
  const optional = url => fetch(url).then(reply => (reply.ok ? reply.json() : null)).catch(() => null);
  const response = await fetch('data/festivals/festivals.json');
  if (!response.ok) throw new Error('Festival list unavailable');
  const festivals = (await response.json()).festivals.map(({ ll, ...record }) => ({ ...record, lon: ll?.[0], lat: ll?.[1] }));
  const announced = await optional('data/announced/announced.json');
  mergeAnnounced(festivals, announced?.editions);
  const regions = unique(festivals.map(record => record.region)).sort();
  const types = tally(festivals, record => record.types || []);
  const kinds = [...FEATURED.filter(name => types.some(([type]) => type === name)), ...types.map(([name]) => name).filter(name => !FEATURED.includes(name))];
  let aboutTexts;
  const festivalAbout = () => (aboutTexts ||= optional('data/festivals/about.json').then(texts => texts || {}));

  // Calendar (calendar.js): festivals by their usual month, or announced dates in data/announced.
  const calendar = festivals.filter(isHeld).map(record => ({ record, when: festivalWhen(record) })).filter(entry => entry.when);
  const whenOf = record => calendar.find(entry => entry.record === record)?.when;
  const whenBadge = when => element('span', when.text, `when ${when.status}`);
  function whenChip(entry) {
    const chip = button('', `wchip ${entry.when.status}`, () => showFestival(entry.record));
    chip.append(element('b', entry.record.name), element('span', entry.when.brief));
    chip.title = `${entry.record.name} · ${entry.when.text}`;
    return chip;
  }
  // Best-known first (festivals are sorted by Wikipedia links), sure dates before usual months.
  const onNow = () => calendar.filter(entry => ['now', 'month'].includes(entry.when.status)).sort((a, b) => b.when.sure - a.when.sure);
  // "over" for this year still carries next year's start, so in December January festivals count as coming next.
  const comingNext = () => calendar.filter(entry => !['now', 'month'].includes(entry.when.status) && entry.when.start > new Date()).sort((a, b) => a.when.start - b.when.start || (b.record.links || 0) - (a.record.links || 0));
  function renderCalendar() {
    const today = new Date();
    byId('cal-sub').textContent = `As of ${today.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}. ${number(calendar.length)} festivals have a usual month on record. “Usually” and “dates TBC” mean only the usual month is known, from past editions, Wikidata or Wikipedia, so check the festival’s site before you travel.`;
    const recent = calendar.filter(entry => entry.when.status === 'over' && entry.when.end && today - entry.when.end < 45 * 864e5).sort((a, b) => b.when.end - a.when.end);
    byId('cal-summary').replaceChildren(...[['Happening now', onNow(), 'Nothing on record for today.'], ['Coming next', comingNext(), 'Nothing on record yet.'], ['Just finished', recent, 'Nothing in the last six weeks.']].map(([heading, entries, empty]) => {
      const box = panel(heading, ...(entries.length ? [element('div', '', 'wchips')] : [element('p', empty, 'meta')]));
      box.querySelector('.wchips')?.append(...entries.slice(0, 8).map(whenChip));
      return box;
    }));
    // Twelve months from this one; each festival sits in the month its next (or current) run starts.
    const first = new Date(today.getFullYear(), today.getMonth(), 1);
    const months = Array.from({ length: 12 }, (_, index) => new Date(first.getFullYear(), first.getMonth() + index, 1));
    const key = date => date.getFullYear() * 12 + date.getMonth();
    const byMonth = new Map(months.map(date => [key(date), []]));
    for (const entry of calendar) byMonth.get(key(entry.when.start))?.push(entry);
    byId('cal-months').replaceChildren(...months.map(date => {
      const entries = byMonth.get(key(date));
      const box = panel(`${MONTHS[date.getMonth()]} ${date.getFullYear()} · ${number(entries.length)}`);
      if (key(date) === key(today)) box.classList.add('current');
      const rows = entries.slice(0, 12).map(entry => {
        const row = button('', 'crow', () => showFestival(entry.record));
        row.append(element('b', entry.record.name), element('span', entry.when.status === 'month' ? 'likely on now' : entry.when.sure && entry.when.status !== 'over' ? entry.when.brief : 'dates TBC', `when ${entry.when.status}`));
        row.title = `${entry.record.name} · ${entry.when.text}`;
        return row;
      });
      box.append(...(rows.length ? rows : [element('p', 'No festivals on record.', 'meta')]));
      if (entries.length > 12) box.append(element('p', `and ${number(entries.length - 12)} more`, 'meta'));
      return box;
    }));
  }

  const previous = byId('previous');
  const next = byId('next');
  let items = [];
  let page = 0;
  let pageCount = 1;

  // Kind-of-music chips, in the place of FilmFest's festival strip.
  const chips = ['', ...kinds].map(name => button(name || 'All', 'fchip', () => { go(name ? 'festivals' : 'home'); kind.value = name; if (name) renderList(); }));
  byId('festival-strip').append(...chips);

  // Strips that scroll show it: data-more names the cut-off edges (CSS fades them), sideways strips get ‹ › buttons.
  function hintScroll(strip, vertical) {
    const arrows = vertical ? [] : [-1, 1].map(step => {
      const arrow = button(step < 0 ? '‹' : '›', `more ${step < 0 ? 'prev' : 'next'}`, () => strip.scrollBy({ left: step * strip.clientWidth * 0.7, behavior: 'smooth' }));
      arrow.tabIndex = -1;
      arrow.setAttribute('aria-hidden', 'true');
      return arrow;
    });
    const update = () => {
      if (arrows.length && !strip.contains(arrows[0])) strip.prepend(arrows[0]), strip.append(arrows[1]);
      strip.dataset.more = vertical
        ? (strip.scrollTop + strip.clientHeight < strip.scrollHeight - 2 ? 'down' : '')
        : [strip.scrollLeft > 2 && 'left', strip.scrollLeft + strip.clientWidth < strip.scrollWidth - 2 && 'right'].filter(Boolean).join(' ');
    };
    strip.addEventListener('scroll', update, { passive: true });
    if (!vertical) strip.addEventListener('focusin', event => event.target.matches(':focus-visible') && event.target.scrollIntoView({ block: 'nearest', inline: 'center' }));
    new ResizeObserver(update).observe(strip);
    new MutationObserver(update).observe(strip, { childList: true, subtree: true, characterData: true, attributeFilter: ['hidden'] });
    update();
  }
  hintScroll(byId('festival-strip'));
  hintScroll(byId('tabs'));
  hintScroll(byId('past-types'));
  hintScroll(document.querySelector('#home .body'), true);

  // Detail sheet
  function open(title, category) {
    const heading = element('h2', title);
    heading.id = 'detail-title';
    content.replaceChildren(element('p', category, 'tag'), heading);
    if (!detail.open) detail.showModal();
    detail.scrollTop = 0;
  }
  function list(heading, values) {
    if (!values.length) return;
    const ul = element('ul');
    for (const value of values) {
      const li = element('li');
      li.append(value);
      ul.append(li);
    }
    content.append(element('h3', heading), ul);
  }
  function showFestival(record) {
    open(record.name, [record.region, !isHeld(record) && 'No longer held'].filter(Boolean).join(' · '));
    if (record.logo) {
      const img = element('img', '', 'wlogo');
      img.src = record.logo.file;
      img.alt = `${record.name} logo`;
      content.append(img);
    }
    const facts = [placeOf(record) + (record.approx ? ' (map position approximate)' : ''), isHeld(record) ? record.since && `since ${record.since}` : lifespan(record), isHeld(record) && record.month && `usually ${record.month}`].filter(Boolean).join(' · ');
    if (record.types) content.append(element('p', `Music: ${record.types.join(', ')}`, 'meta'));
    if (statusText(record)) content.append(element('p', statusText(record), `tag ${statusOf(record)}`));
    content.append(element('p', facts, 'meta'));
    const when = whenOf(record);
    if (when) content.append(whenBadge(when));
    const about = element('p', record.desc ? `${sentence(record.desc)}.` : '');
    content.append(about);
    festivalAbout().then(texts => { if (texts[record.id]) about.textContent = texts[record.id]; });
    if (!isHeld(record)) content.append(element('p', 'Kept in the archive of festivals no longer held. The years come from Wikidata; the sources below have the full story.', 'meta'));
    list('Sources', [
      ...(record.editions || []).filter(event => event.datesSource).map(event => source(event.datesSource, `${event.year} dates`)),
      record.url && source(record.url, isHeld(record) ? 'Official festival website' : 'Former festival website (may be offline)'),
      record.wiki && source(record.wiki, 'Wikipedia'),
      source(`https://www.wikidata.org/wiki/${record.id}`, 'Wikidata')
    ].filter(Boolean));
    if (record.logo) {
      const credit = element('p', `Logo: ${record.logo.credit || 'Wikimedia Commons'}, `, 'meta');
      credit.append(source(record.logo.licenseUrl || record.logo.source, record.logo.license || 'see licence'), ' via ', source(record.logo.source, 'Wikimedia Commons'));
      content.append(credit);
    }
  }
  function showAbout() {
    open('About MusicFest Guide', 'About');
    const G = 'https://github.com/omshivaprakash/musicfest-guide';
    const about = element('div', '', 'about');
    const section = (heading, ...parts) => {
      const p = element('p');
      for (const part of parts) p.append(Array.isArray(part) ? source(...part) : part);
      about.append(...(heading ? [element('h3', heading)] : []), p);
    };
    section('', `An independent, non-commercial guide to ${number(festivals.length)} music festivals in ${number(unique(festivals.map(record => record.country)).length)} countries: where each is held, when it usually happens, since when, and which have ended. It is built for education and research, and is not affiliated with, endorsed by or sponsored by any festival.`);
    section('', 'It is a sister of ', ['https://omshivaprakash.github.io/filmfest-guide/', 'FilmFest Guide'], ' and ', ['https://omshivaprakash.github.io/litfest-speaker-guide/', 'LitFest Guide'], ', and is built the same way.');
    section('Where the information comes from', 'The festival list comes from ', ['https://www.wikidata.org/', 'Wikidata'], ': every item that is a music festival or one of its kinds (jazz, folk, opera, chamber music, eisteddfod and more), refreshed every week. Short descriptions come from English Wikipedia and logos from Wikimedia Commons. Every festival links to its sources, and the festival’s own site is always the final word.');
    section('What to keep in mind', 'Dates are never guessed. The calendar uses a usual month only when Wikidata records one, a clear majority of past editions started in the same month, or the Wikipedia article says so, so check the festival’s site before you travel. Wikidata is richer for Europe and North America than for India and Africa, so some well-known festivals are still missing or thin. Maps place a festival by one point and are schematic.');
    section('How kinds of music are worked out', 'Each festival can carry kinds such as classical, jazz and blues, folk and traditional, or Indian classical. They come from the festival’s classes and genres on Wikidata plus words in its name and description, so treat them as a guide. A festival can have more than one kind, and some have none.');
    section('Open data', 'The facts here are open data under ', ['https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0'], '. The Wikidata list is CC0 and Wikipedia descriptions are CC BY-SA 4.0. See ', [`${G}/blob/main/LICENSE-DATA.md`, 'the data licence'], '. The code is MIT.');
    section('Logos', 'Logos belong to their owners and are shown only to identify a festival. Images from Wikimedia Commons keep their own licence and are credited where they appear.');
    section('Your privacy', 'No account, no tracking, no analytics and no cookies. Pages, data, fonts and images are served from this site, so opening it sends nothing to anyone else. Links to festival sites open only when you tap them.');
    section('Language (beta)', 'Menus, headings and buttons can be shown in Kannada or Hindi. Festival names, descriptions and data stay as published. These translations are new, so corrections from native speakers are welcome on GitHub.');
    about.append(document.querySelector('#home .lsw').cloneNode(true));
    section('Use it as an app', 'The site is plain files with no server of its own. Add it to your home screen from your browser’s menu, and it opens offline once you have visited.');
    section('Corrections, removal and contact', 'Spotted a mistake, or want a festival or image changed or removed? ', [`${G}/issues/new`, 'Open an issue on GitHub'], ' and say what and where.');
    section('Idea and credit', 'The idea for this guide, its direction and what goes into it come from ', ['https://omshivaprakash.github.io/', 'omshivaprakash'], '. Having the idea counts as much as building the site or gathering the data: each is an equal contribution, and each is credited. The facts themselves come from the people who record festivals on Wikidata and Wikipedia, from the festivals’ own published programmes, and from everyone who sends a correction.');
    section('', 'Code, data and documentation: ', [G, 'github.com/omshivaprakash/musicfest-guide'], ' · Built by ', ['https://omshivaprakash.github.io/', 'omshivaprakash'], '.');
    content.append(about);
  }
  byId('open-about').addEventListener('click', showAbout);
  byId('open-explore').addEventListener('click', () => go('map'));
  byId('open-search').addEventListener('click', () => { go('festivals'); search.focus(); });

  function result(tag, title, subtitle, action, icon = '', photo) {
    return () => {
      const card = button('', 'result', action);
      const copy = element('span', '', 'result-copy');
      copy.append(element('span', tag, 'tag'), element('span', title, 'card-title'), element('span', subtitle, 'card-copy'));
      card.append(thumbnail(icon, photo), copy);
      return card;
    };
  }
  function kpis(target, values) {
    target.replaceChildren(...values.map(([value, caption]) => {
      const tile = element('div', '', 'kpi');
      tile.append(element('b', typeof value === 'number' ? number(value) : value), element('span', caption));
      return tile;
    }));
  }
  function barList(rows) {
    const peak = Math.max(1, ...rows.map(([, count]) => count));
    return rows.map(([name, count, action]) => {
      const row = button('', 'vb', action);
      const fill = element('i');
      fill.style.width = `${Math.max(1, (count / peak) * 100)}%`;
      row.append(element('span', name), fill, element('em', number(count)));
      row.title = `${name}: ${number(count)}`;
      return row;
    });
  }
  // Open the festival list with one filter set.
  function listWith(control, value) {
    go('festivals');
    control.value = value;
    renderList();
  }

  // Home
  function renderHome() {
    const held = festivals.filter(isHeld);
    kpis(byId('home-kpis'), [
      [festivals.length, 'music festivals worldwide'],
      [unique(festivals.map(record => record.country)).length, 'countries with a festival'],
      [held.length, 'still held'],
      [calendar.length, 'with a usual month on record'],
      [festivals.filter(record => record.types?.includes('Classical')).length, 'classical festivals'],
      [festivals.filter(record => record.country === 'India').length, 'in India']
    ]);
    byId('home-when').replaceChildren(...[['Happening now', onNow()], ['Next up', comingNext()]].filter(([, entries]) => entries.length).map(([heading, entries]) => {
      const box = panel(heading, element('div', '', 'wchips'));
      box.lastChild.append(...entries.slice(0, 12).map(whenChip), button('Full calendar ›', 'hlink', () => go('calendar')));
      return box;
    }));
    byId('ov-when').replaceChildren(...[['Happening now', onNow()], ['Next up', comingNext()]].filter(([, entries]) => entries.length).flatMap(([heading, entries]) => {
      const row = element('div', '', 'wchips');
      row.append(...entries.slice(0, 6).map(whenChip));
      return [element('h5', heading), row];
    }), button('Full calendar ›', 'hlink', () => go('calendar')));
    // Festival of the month: the best-known festival usually held this month.
    const month = new Date().toLocaleString('en-GB', { month: 'long' });
    const [pick, ...others] = held.filter(record => record.month?.includes(month));
    if (pick) {
      const card = button('', 'fom', () => showFestival(pick));
      const copy = element('span');
      copy.append(element('b', pick.name), element('span', [placeOf(pick), `usually ${pick.month}`].join(' · '), 'd'), element('span', sentence(pick.desc), 'd'));
      card.append(thumbnail(initials(pick.name), pick.logo), copy);
      const also = element('p', others.length ? 'Also this month: ' : '', 'meta');
      others.slice(0, 4).forEach((record, index) => also.append(index ? ', ' : '', button(record.name, 'credit-link', () => showFestival(record))));
      byId('ov-fom').replaceChildren(panel(`Festival of the month · ${month}`, card, also));
    }
    const stats = [panel(`Festivals by kind of music · ${types.length} kinds`, ...barList(types.map(([name, count]) => [name, count, () => listWith(kind, name)])))];
    const decades = new Map();
    for (const record of festivals) if (record.since) {
      const decade = Math.max(1900, Math.floor(record.since / 10) * 10);
      decades.set(decade, (decades.get(decade) || 0) + 1);
    }
    if (decades.size > 1) {
      const peak = Math.max(...decades.values());
      const bars = element('div', '', 'bars');
      for (let decade = 1900; decade <= Math.max(...decades.keys()); decade += 10) {
        const count = decades.get(decade) || 0;
        const bar = element('div');
        bar.title = `${decade === 1900 ? '1900s and earlier' : `${decade}s`}: ${number(count)} festivals founded`;
        const fill = element('i');
        fill.style.height = `${Math.round((count / peak) * 100)}%`;
        bar.append(fill, element('small', `'${String(decade).slice(2)}s`));
        bars.append(bar);
      }
      stats.push(panel('Founded by decade', bars, element('p', `${number([...decades.values()].reduce((a, b) => a + b, 0))} festivals with a known founding year`, 'meta')));
    }
    const byCountry = tally(festivals, record => [record.country]);
    stats.push(panel(`Top countries · ${byCountry.length} in all`, ...barList(byCountry.slice(0, 8).map(([name, count]) => [name, count, () => listWith(country, name)]))));
    byId('home-stats').replaceChildren(...stats);
    const notable = held.filter(record => record.logo).slice(0, 12);
    const tiles = (notable.length ? notable : held.slice(0, 12)).map(record => {
      const tile = button('', 'logo', () => showFestival(record));
      tile.title = `${record.name} · ${record.city || record.country}`;
      tile.append(thumbnail(initials(record.name), record.logo, 'lg'), element('span', record.name));
      return tile;
    });
    byId('home-logos').replaceChildren(...tiles);
    byId('ov-logos').replaceChildren(...tiles.slice(0, 6).map(tile => {
      const copy = tile.cloneNode(true);
      copy.addEventListener('click', () => tile.click());
      return copy;
    }));
    renderSync();
  }
  // Data freshness: sync.json lists each source; a scheduled extractor stamps data/<id>/sync.json when its data changes.
  let syncSources;
  function renderSync() {
    syncSources ||= fetch('sync.json').then(reply => (reply.ok ? reply.json() : { sources: [] })).then(({ sources }) => Promise.all(sources.map(entry => (entry.updated
      ? entry
      : fetch(`data/${entry.id}/sync.json`).then(reply => (reply.ok ? reply.json() : {})).catch(() => ({})).then(stamp => ({ ...entry, ...stamp })))))).catch(() => []);
    syncSources.then(sources => {
      const rows = sources.map(entry => {
        const days = entry.updated ? Math.round((Date.now() - new Date(entry.updated)) / 864e5) : null;
        const when = days === null ? 'not synced yet' : `updated ${new Intl.RelativeTimeFormat('en', { numeric: 'auto' }).format(-days, 'day')}`;
        const row = element('li');
        row.append(element('b', entry.label), ` · ${when}`, entry.records ? ` · ${number(entry.records)} records` : '', entry.schedule ? ` · refreshed ${entry.schedule}` : '');
        return row;
      });
      byId('sync-list').replaceChildren(...rows);
      byId('home-sync').hidden = !rows.length;
    });
  }

  // Map
  function svgNode(tag, attrs) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    return node;
  }
  function worldMap(points) {
    const [W, H, x0, x1, y0, y1] = [720, 330, -180, 180, -56, 80];
    const px = lon => ((lon - x0) / (x1 - x0)) * W;
    const py = lat => ((y1 - lat) / (y1 - y0)) * H;
    const svg = svgNode('svg', { class: 'map', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'World map' });
    for (let lon = -150; lon <= 180; lon += 30) svg.append(svgNode('path', { class: 'grat', d: `M${px(lon)} 0V${H}` }));
    for (let lat = -30; lat <= 60; lat += 30) svg.append(svgNode('path', { class: 'grat', d: `M0 ${py(lat)}H${W}` }));
    for (const outline of Object.values(LAND)) svg.append(svgNode('polygon', { class: 'land', points: outline.map(([lon, lat]) => `${px(lon).toFixed(1)},${py(lat).toFixed(1)}`).join(' ') }));
    for (const point of points) {
      const dot = svgNode('circle', { cx: px(point.lon).toFixed(1), cy: py(point.lat).toFixed(1), r: point.r, tabindex: 0 });
      const title = svgNode('title', {});
      title.textContent = point.title;
      dot.append(title);
      dot.addEventListener('click', point.action);
      dot.addEventListener('keydown', event => { if (event.key === 'Enter') point.action(); });
      svg.append(dot);
    }
    return svg;
  }
  function renderMap() {
    const scoped = festivals.filter(record => isHeld(record) && record.lon !== undefined && (!kind.value || record.types?.includes(kind.value)));
    byId('ex-note').textContent = `${number(scoped.length)} festivals still held${kind.value ? ` · ${kind.value}` : ''}. Tap a dot to open a festival, or a country to list its festivals.`;
    byId('ex-map').replaceChildren(worldMap(scoped.map(record => ({ lon: record.lon, lat: record.lat, r: record.links > 30 ? 3.5 : 2, title: `${record.name} · ${record.city || record.country}`, action: () => showFestival(record) }))));
    byId('ex-bars').replaceChildren(panel('Countries', ...barList(tally(scoped, record => [record.country]).slice(0, 20).map(([name, count]) => [name, count, () => listWith(country, name)]))));
  }

  // Festival list and archive
  const pastFestivals = () => festivals.filter(record => !isHeld(record)).sort((a, b) => (b.ended || 0) - (a.ended || 0) || (b.links || 0) - (a.links || 0));
  function pastTypes(pool) {
    const strip = byId('past-types');
    const counts = [...tally(pool, record => record.types || []), [UNTYPED, pool.filter(record => !record.types?.length).length]];
    options(kind, counts.map(([name, count]) => [name, `${name} (${number(count)})`]), 'All kinds');
    strip.querySelectorAll('.fchip').forEach(chip => chip.remove());
    strip.append(...[['', pool.length], ...counts].map(([name, count]) => {
      const chip = button(`${name || 'All'} (${number(count)})`, 'fchip', () => { kind.value = name; renderList(); });
      chip.setAttribute('aria-pressed', String(kind.value === name));
      return chip;
    }));
    const typed = pool.filter(record => record.types?.length).length;
    byId('past-note').textContent = `${number(pool.length)} festivals that Wikidata records as ended. Years come from Wikidata; ${number(pool.length - typed)} have no type on record, so they sit under “${UNTYPED}”.`;
  }
  function renderList() {
    byId('kind-label').hidden = view === 'past';
    byId('past-types').hidden = byId('past-note').hidden = view !== 'past';
    if (view === 'festivals') options(kind, types.map(([name, count]) => [name, `${name} (${number(count)})`]), 'All kinds of music');
    const pool = view === 'past' ? pastFestivals() : festivals;
    if (view === 'past') pastTypes(pool);
    options(facet, unique(pool.map(record => record.region)).sort().map(value => [value, value]), 'All regions');
    search.placeholder = view === 'past' ? 'Search festivals no longer held…' : 'Search festivals, cities, states, countries…';
    const query = normalize(search.value.trim()).split(/\s+/).filter(Boolean);
    const match = values => query.every(term => normalize(values.flat(Infinity).filter(Boolean).join(' ')).includes(term));
    const rows = pool.filter(record => (!facet.value || record.region === facet.value) && (!kind.value || (kind.value === UNTYPED ? !record.types?.length : record.types?.includes(kind.value))));
    // Country, state and city narrow each other.
    const placeOptions = (select, keyOf, scoped, label) => options(select, tally(scoped, record => [keyOf(record)].filter(Boolean)).sort((a, b) => a[0].localeCompare(b[0])).map(([name, count]) => [name, `${name} (${number(count)})`]), label);
    placeOptions(country, record => record.country, rows, 'All countries');
    const inCountry = rows.filter(record => !country.value || record.country === country.value);
    placeOptions(state, record => record.state, inCountry, 'All states');
    const inState = inCountry.filter(record => !state.value || record.state === state.value);
    placeOptions(city, cityOf, inState, 'All cities');
    items = inState.filter(record => (!city.value || cityOf(record) === city.value) && match([record.name, record.city, record.state, record.country, record.region, record.month, record.desc, record.types])).map(record => view === 'past'
      ? result([(kind.value !== UNTYPED && kind.value) || record.types?.[0] || record.region, lifespan(record)].filter(Boolean).join(' · '), record.name, placeOf(record), () => showFestival(record), initials(record.name), record.logo)
      : result([record.types?.[0] || record.region, record.since && `since ${record.since}`, !isHeld(record) && statusText(record)].filter(Boolean).join(' · '), record.name, [placeOf(record), record.month && `usually ${record.month}`].filter(Boolean).join(' · '), () => showFestival(record), initials(record.name), record.logo));
    results.dataset.empty = 'No matches. Try a different search or filter.';
    byId('archive-title').textContent = viewTabs[view];
    chips.forEach((chip, index) => chip.setAttribute('aria-pressed', String((kinds[index - 1] || '') === kind.value)));
    page = 0;
    paginate();
  }
  function paginate() {
    const style = getComputedStyle(results);
    const columns = Number(style.getPropertyValue('--columns')) || 1;
    const row = parseFloat(style.gridAutoRows) || 72;
    const gap = parseFloat(style.rowGap) || 0;
    const rows = Math.max(1, Math.floor((results.clientHeight + gap) / (row + gap)));
    const size = columns * rows;
    pageCount = Math.max(1, Math.ceil(items.length / size));
    page = Math.min(page, pageCount - 1);
    const first = page * size;
    const visible = items.slice(first, first + size);
    results.replaceChildren(...(visible.length ? visible.map(makeCard => makeCard()) : [element('p', results.dataset.empty, 'empty')]));
    byId('count').textContent = items.length ? `${number(first + 1)}–${number(first + visible.length)} of ${number(items.length)}` : '0 results';
    byId('page-status').textContent = `Page ${page + 1} of ${pageCount}`;
    previous.setAttribute('aria-disabled', String(page === 0));
    next.setAttribute('aria-disabled', String(page + 1 === pageCount));
  }

  // Routing: #<tab> picks the view or the home pane.
  function go(nextView, resetFilters = true) {
    if (resetFilters) for (const input of [search, facet, kind, country, state, city]) input.value = '';
    view = nextView;
    const url = new URL(location.href);
    url.hash = nextView === 'home' ? (homeTab === 'overview' ? '' : homeTab) : nextView;
    if (url.href !== location.href) history.pushState(null, '', url);
    render();
  }
  function readLocation() {
    const tab = location.hash.slice(1);
    view = Object.hasOwn(viewTabs, tab) ? tab : 'home';
    homeTab = Object.hasOwn(homeTabs, tab) ? tab : 'overview';
  }
  function render() {
    byId('loading')?.remove();
    const refocus = byId('tabs').contains(document.activeElement);
    byId('tabs').replaceChildren(...Object.entries({ ...homeTabs, ...viewTabs }).map(([key, text]) => {
      const link = element('a', text);
      link.href = key === 'overview' ? './' : `#${key}`;
      if (key === (view === 'home' ? homeTab : view)) link.setAttribute('aria-current', 'page');
      link.addEventListener('click', event => {
        event.preventDefault();
        if (Object.hasOwn(homeTabs, key)) homeTab = key;
        go(Object.hasOwn(homeTabs, key) ? 'home' : key);
      });
      return link;
    }));
    if (refocus) byId('tabs').querySelector('[aria-current]')?.focus();
    byId('tabs').querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
    for (const pane of document.querySelectorAll('[data-pane]')) pane.hidden = pane.dataset.pane !== homeTab;
    document.body.dataset.view = view;
    byId('home').hidden = view !== 'home';
    byId('archive').hidden = byId('pager').hidden = !listViews.includes(view);
    byId('explore').hidden = view !== 'map';
    byId('calendar').hidden = view !== 'calendar';
    if (view === 'home') renderHome();
    else if (view === 'map') renderMap();
    else if (view === 'calendar') renderCalendar();
    else renderList();
    if (view !== 'festivals') chips.forEach((chip, index) => chip.setAttribute('aria-pressed', String(index === 0 && view === 'home')));
  }

  for (const input of [search, facet, kind, country, state, city]) input.addEventListener('input', renderList);
  byId('reset').addEventListener('click', () => {
    for (const input of [search, facet, kind, country, state, city]) input.value = '';
    renderList();
  });
  for (const [control, step] of [[previous, -1], [next, 1]]) {
    control.addEventListener('click', () => {
      if (control.getAttribute('aria-disabled') === 'true') return;
      page += step;
      paginate();
    });
  }
  let size = '';
  new ResizeObserver(() => {
    const nextSize = `${results.clientWidth}x${results.clientHeight}`;
    if (nextSize === size || byId('archive').hidden) return;
    size = nextSize;
    paginate();
  }).observe(results);
  window.addEventListener('popstate', () => {
    readLocation();
    render();
  });
  readLocation();
  render();
}
start().catch(error => {
  console.error(error);
  byId('loading')?.remove();
  document.querySelector('.app').append(element('p', 'The festival list could not load. Refresh to try again.', 'empty'));
});
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
