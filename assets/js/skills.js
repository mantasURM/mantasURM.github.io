/* =========================================================
   12 LD – Kompetencijų pažangos modulis (kompetencijos.html)
   Privaloma dalis: dinamiškai generuojamos įgūdžių kortelės,
                    būsenos keitimas, XP / lygio / rango,
                    progreso juostos ir statistikos atnaujinimas.
   Papildoma dalis: būsenų saugojimas naršyklės Local Storage.
   ========================================================= */

/* ---------------- Duomenys ---------------- */

// Galimos įgūdžių būsenos (tos pačios kaip 10 LD)
const STATUSES = ['Planuojama', 'Mokomasi', 'Atlikta'];

// CSS klasių priesagos kiekvienai būsenai (stiliai – custom.css)
const STATUS_CLASS = {
  Planuojama: 'planned',
  Mokomasi: 'learning',
  Atlikta: 'done',
};

// Pradiniai įgūdžiai (10 LD reikšmės, 20–80 XP, iš viso 400 XP)
const INITIAL_SKILLS = [
  { id: 'react',     name: 'React',                                 status: 'Planuojama', xp: 45 },
  { id: 'dsp',       name: 'Skaitmeninis signalų apdorojimas (DSP)', status: 'Planuojama', xp: 80 },
  { id: 'js',        name: 'JavaScript',                            status: 'Mokomasi',   xp: 50 },
  { id: 'cpp',       name: 'C/C++ mikrovaldikliams',                status: 'Mokomasi',   xp: 70 },
  { id: 'git',       name: 'Git ir GitHub',                         status: 'Mokomasi',   xp: 25 },
  { id: 'html-css',  name: 'HTML ir CSS',                           status: 'Atlikta',    xp: 40 },
  { id: 'pcb',       name: 'PCB projektavimas (KiCad)',             status: 'Atlikta',    xp: 60 },
  { id: 'soldering', name: 'Litavimas ir montavimas',               status: 'Atlikta',    xp: 30 },
];

// Lygių ir rangų lentelė (min – mažiausias XP, reikalingas lygiui pasiekti)
const LEVELS = [
  { level: 1, min: 0,   rank: 'Pradedantysis' },
  { level: 2, min: 50,  rank: 'Praktikantas' },
  { level: 3, min: 150, rank: 'Specialistas' },
  { level: 4, min: 300, rank: 'Profesionalas' },
];

const STORAGE_KEY = 'skillTracker.statuses';

// Darbinė įgūdžių kopija (pradinis masyvas lieka nepakeistas)
let skills = [];

/* ---------------- Local Storage (papildoma dalis) ---------------- */

// Išsaugo tik kiekvieno įgūdžio būseną: { react: 'Planuojama', ... }
function saveSkills() {
  const statuses = {};
  skills.forEach((skill) => { statuses[skill.id] = skill.status; });
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(statuses));
  } catch (e) {
    console.warn('Nepavyko išsaugoti į Local Storage:', e);
  }
}

// Sukuria įgūdžių sąrašą: pradiniai duomenys + išsaugotos būsenos (jei yra)
function loadSkills() {
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
  } catch (e) {
    saved = null; // sugadinti duomenys – naudojamos pradinės būsenos
  }

  return INITIAL_SKILLS.map((skill) => {
    const savedStatus = saved && saved[skill.id];
    return {
      ...skill,
      status: STATUSES.includes(savedStatus) ? savedStatus : skill.status,
    };
  });
}

/* ---------------- Skaičiavimai ---------------- */

// Bendra XP – tik „Atlikta“ būsenos įgūdžiai
function calculateTotalXp() {
  return skills
    .filter((skill) => skill.status === 'Atlikta')
    .reduce((sum, skill) => sum + skill.xp, 0);
}

// Grąžina lygio objektą pagal XP kiekį
function getLevelInfo(xp) {
  let current = LEVELS[0];
  for (const level of LEVELS) {
    if (xp >= level.min) current = level;
  }
  return current;
}

// Progresas nuo einamojo lygio pradžios iki kito lygio ribos
function calculateProgress(xp) {
  const current = getLevelInfo(xp);
  const next = LEVELS.find((level) => level.level === current.level + 1);

  if (!next) {
    return { current, next: null, percent: 100, gained: xp - current.min, needed: 0, left: 0 };
  }

  const gained = xp - current.min;           // pvz. 100 - 50 = 50
  const needed = next.min - current.min;     // pvz. 150 - 50 = 100
  const percent = Math.round((gained / needed) * 100);
  return { current, next, percent, gained, needed, left: next.min - xp };
}

/* ---------------- Atvaizdavimas ---------------- */

// Sukuria vienos įgūdžio kortelės DOM elementą
function createSkillCard(skill) {
  const cls = STATUS_CLASS[skill.status];

  const card = document.createElement('article');
  card.className = 'st-card';
  card.dataset.id = skill.id;

  const title = document.createElement('h5');
  title.className = 'st-card-title';
  title.textContent = skill.name;

  const meta = document.createElement('div');
  meta.className = 'st-card-meta';

  const status = document.createElement('span');
  status.className = `st-status st-status--${cls}`;
  status.textContent = skill.status;

  const xp = document.createElement('span');
  xp.className = 'st-xp';
  xp.textContent = `${skill.xp} XP`;

  meta.append(status, xp);

  // Būsenos keitimo pasirinkimas
  const label = document.createElement('label');
  label.className = 'st-status-select';
  label.textContent = 'Keisti būseną: ';

  const select = document.createElement('select');
  select.dataset.id = skill.id;
  select.setAttribute('aria-label', `Įgūdžio „${skill.name}“ būsena`);
  STATUSES.forEach((value) => {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = value;
    option.selected = value === skill.status;
    select.append(option);
  });
  label.append(select);

  card.append(title, meta, label);
  return card;
}

// Sugeneruoja visas korteles ir sudeda į atitinkamas lentos kategorijas
function renderBoard() {
  STATUSES.forEach((status) => {
    const column = document.querySelector(`.st-column-body[data-status="${status}"]`);
    const columnSkills = skills.filter((skill) => skill.status === status);

    column.replaceChildren(...columnSkills.map(createSkillCard));

    if (columnSkills.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'st-empty';
      empty.textContent = 'Įgūdžių nėra';
      column.append(empty);
    }

    document.querySelector(`.st-count[data-count="${status}"]`).textContent = columnSkills.length;
  });
}

// Atnaujina bendrą XP, lygį, rangą, lygių juostelę ir progreso juostą
function renderProgress() {
  const totalXp = calculateTotalXp();
  const { current, next, percent, left } = calculateProgress(totalXp);

  document.getElementById('stTotalXp').textContent = `${totalXp} XP`;
  document.getElementById('stLevel').textContent = current.level;
  document.getElementById('stRank').textContent = current.rank;

  document.querySelectorAll('#stLevels li').forEach((li) => {
    li.classList.toggle('is-current', Number(li.dataset.level) === current.level);
  });

  const fill = document.getElementById('stProgressFill');
  const track = document.getElementById('stProgressTrack');
  fill.style.width = `${percent}%`;
  track.setAttribute('aria-valuenow', percent);

  if (next) {
    document.getElementById('stProgressTitle').textContent = `Iki ${next.level} lygio (${next.rank})`;
    document.getElementById('stProgressXp').textContent = `${totalXp} / ${next.min} XP`;
    document.getElementById('stProgressPercent').textContent = `${percent} % lygio įveikta`;
    document.getElementById('stProgressLeft').textContent = `Liko ${left} XP`;
  } else {
    // 4 lygis – maksimalus progresas
    document.getElementById('stProgressTitle').textContent = 'Pasiektas aukščiausias lygis';
    document.getElementById('stProgressXp').textContent = `${totalXp} XP`;
    document.getElementById('stProgressPercent').textContent = '100 % – maksimalus progresas';
    document.getElementById('stProgressLeft').textContent = 'Liko 0 XP';
  }
}

// Atnaujina statistiką: visų, atliktų įgūdžių skaičių ir procentą
function renderStats() {
  const total = skills.length;
  const done = skills.filter((skill) => skill.status === 'Atlikta').length;
  const percent = total === 0 ? 0 : (done / total) * 100;

  document.getElementById('stStatTotal').textContent = total;
  document.getElementById('stStatDone').textContent = done;
  // Lietuviškas formatas: 37,5 %
  document.getElementById('stStatPercent').textContent =
    `${Number(percent.toFixed(1)).toString().replace('.', ',')} %`;
}

// Atnaujina visą modulį
function renderAll() {
  renderBoard();
  renderProgress();
  renderStats();
}

/* ---------------- Būsenos keitimas ---------------- */

function changeSkillStatus(id, newStatus) {
  const skill = skills.find((s) => s.id === id);
  if (!skill || !STATUSES.includes(newStatus) || skill.status === newStatus) return;

  skill.status = newStatus;
  saveSkills();
  renderAll();

  // Trumpai paryškinama perkelta kortelė
  const moved = document.querySelector(`.st-card[data-id="${id}"]`);
  if (moved) moved.classList.add('st-card--moved');
}

function resetSkills() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (e) { /* ignoruojama */ }
  skills = INITIAL_SKILLS.map((skill) => ({ ...skill }));
  renderAll();
}

/* ---------------- Paleidimas ---------------- */

document.addEventListener('DOMContentLoaded', () => {
  const board = document.querySelector('.skill-tracker .st-board');
  if (!board) return;

  skills = loadSkills();
  renderAll();

  // Vienas įvykių klausytojas visai lentai (kortelės generuojamos iš naujo)
  board.addEventListener('change', (e) => {
    if (e.target.matches('select[data-id]')) {
      changeSkillStatus(e.target.dataset.id, e.target.value);
    }
  });

  document.getElementById('stReset').addEventListener('click', resetSkills);
});
