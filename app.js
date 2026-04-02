'use strict';

const API = 'https://api.ergoplatform.com';
let radarChartInstance = null;

// ── DOM refs ──────────────────────────────────────────────────────────────────
const walletInput   = document.getElementById('walletInput');
const scanBtn       = document.getElementById('scanBtn');
const resultsEl     = document.getElementById('results');
const loadingEl     = document.getElementById('loadingMsg');
const errorEl       = document.getElementById('errorMsg');
const ergBalanceEl  = document.getElementById('ergBalance');
const tokenCountEl  = document.getElementById('tokenCount');
const diversityEl   = document.getElementById('diversityScore');
const whaleEl       = document.getElementById('whaleFactor');
const personalityEl = document.getElementById('personalityBadge');
const oracleTextEl  = document.getElementById('oracleText');
const oracleTierEl  = document.getElementById('oracleTier');
const tokenGridEl   = document.getElementById('tokenGrid');

// ── Events ────────────────────────────────────────────────────────────────────
scanBtn.addEventListener('click', () => scan());
walletInput.addEventListener('keydown', e => { if (e.key === 'Enter') scan(); });

// ── Main scan ─────────────────────────────────────────────────────────────────
async function scan() {
  const addr = walletInput.value.trim();
  if (!addr) { showError('Please enter an Ergo wallet address.'); return; }
  if (!addr.startsWith('9') || addr.length < 50) {
    showError('That does not look like a valid Ergo address (should start with "9" and be ~51+ chars).');
    return;
  }

  setLoading(true);
  hideError();
  hide(resultsEl);

  try {
    const data = await fetchWallet(addr);
    render(data);
  } catch (err) {
    showError('Could not fetch wallet data: ' + (err.message || err));
  } finally {
    setLoading(false);
  }
}

// ── Fetch ─────────────────────────────────────────────────────────────────────
async function fetchWallet(addr) {
  // Fetch all UTXOs for the address (confirmed)
  const url = `${API}/api/v1/addresses/${addr}/balance/confirmed`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`API error ${res.status}: ${res.statusText}`);
  const balance = await res.json();
  return balance;
}

// ── Render ────────────────────────────────────────────────────────────────────
function render(balance) {
  const nanoErg = balance.nanoErgs || 0;
  const erg = nanoErg / 1e9;
  const tokens = balance.tokens || [];

  // ── Stats ──────────────────────────────────────────────────────────────────
  ergBalanceEl.textContent  = formatErg(erg);
  tokenCountEl.textContent  = tokens.length;

  const diversity = computeDiversity(tokens, erg);
  diversityEl.textContent   = diversity.score.toFixed(1) + ' / 10';

  const whale = computeWhale(erg, tokens);
  whaleEl.textContent = whale.label;
  whaleEl.style.color = whale.color;

  // ── Polar area chart ──────────────────────────────────────────────────────
  renderChart(tokens, erg);

  // ── Oracle ────────────────────────────────────────────────────────────────
  const oracle = generateOracle(erg, tokens, diversity, whale);
  personalityEl.textContent = oracle.personality;
  oracleTextEl.textContent  = oracle.reading;
  oracleTierEl.textContent  = oracle.tierLabel;
  oracleTierEl.className    = 'oracle-tier ' + oracle.tierClass;

  // ── Token grid ────────────────────────────────────────────────────────────
  renderTokenGrid(tokens);

  show(resultsEl);
}

// ── Chart ─────────────────────────────────────────────────────────────────────
function renderChart(tokens, erg) {
  if (radarChartInstance) { radarChartInstance.destroy(); radarChartInstance = null; }

  const ctx = document.getElementById('radarChart').getContext('2d');

  // Build polar area data: categories
  // 1) ERG weight, 2) token count, 3) NFT count, 4) variety, 5) whale score, 6) age proxy
  const nftCount    = tokens.filter(t => isNft(t)).length;
  const tokenCount  = tokens.length;
  const variety     = Math.min(tokenCount, 20) / 20 * 10;
  const nftScore    = Math.min(nftCount, 10) / 10 * 10;
  const ergScore    = Math.min(erg / 1000, 1) * 10;          // 1000 ERG = full score
  const whale       = Math.min(erg / 5000, 1) * 10;
  const typeDiv     = calcTypeDiv(tokens);                    // unique token categories 0-10

  const labels = ['ERG Wealth', 'Token Count', 'NFTs', 'Variety', 'Whale Index', 'Type Diversity'];
  const values = [
    +ergScore.toFixed(2),
    +Math.min(tokenCount / 3, 10).toFixed(2),
    +nftScore.toFixed(2),
    +variety.toFixed(2),
    +whale.toFixed(2),
    +typeDiv.toFixed(2),
  ];

  const colors = [
    'rgba(0,212,255,0.7)',
    'rgba(124,58,237,0.7)',
    'rgba(245,158,11,0.7)',
    'rgba(16,185,129,0.7)',
    'rgba(239,68,68,0.7)',
    'rgba(251,191,36,0.7)',
  ];

  radarChartInstance = new Chart(ctx, {
    type: 'polarArea',
    data: {
      labels,
      datasets: [{
        data: values,
        backgroundColor: colors,
        borderColor: colors.map(c => c.replace('0.7', '1')),
        borderWidth: 1,
      }],
    },
    options: {
      responsive: true,
      plugins: {
        legend: {
          position: 'bottom',
          labels: { color: '#94a3b8', font: { family: 'Courier New', size: 10 }, boxWidth: 12, padding: 8 },
        },
        tooltip: {
          callbacks: {
            label: ctx => ` ${ctx.raw.toFixed(1)} / 10`,
          },
        },
      },
      scales: {
        r: {
          grid: { color: '#1a2a44' },
          ticks: { color: '#475569', backdropColor: 'transparent', font: { size: 9 } },
          pointLabels: { display: false },
          min: 0, max: 10,
        },
      },
    },
  });
}

// ── Token grid ────────────────────────────────────────────────────────────────
function renderTokenGrid(tokens) {
  tokenGridEl.innerHTML = '';
  if (tokens.length === 0) {
    tokenGridEl.innerHTML = '<p style="color:var(--muted);font-size:0.8rem;">No tokens found in this wallet.</p>';
    return;
  }
  const sorted = [...tokens].sort((a, b) => (b.amount || 0) - (a.amount || 0));
  sorted.forEach(t => {
    const name   = t.name || shortId(t.tokenId);
    const amount = formatTokenAmount(t.amount, t.decimals);
    const nft    = isNft(t);
    const rare   = isRare(t);
    const card   = document.createElement('div');
    card.className = 'token-card';
    card.innerHTML = `
      <div class="token-name" title="${t.name || t.tokenId}">${sanitize(name)}</div>
      <div class="token-id" title="${t.tokenId}">${t.tokenId}</div>
      <div class="token-amount">${sanitize(amount)}</div>
      <span class="token-tag ${nft ? 'tag-nft' : rare ? 'tag-rare' : 'tag-token'}">${nft ? 'NFT' : rare ? 'Rare' : 'Token'}</span>
    `;
    tokenGridEl.appendChild(card);
  });
}

// ── Oracle logic ──────────────────────────────────────────────────────────────
function generateOracle(erg, tokens, diversity, whale) {
  const nftCount   = tokens.filter(t => isNft(t)).length;
  const tokenCount = tokens.length;

  // Personality archetypes
  let personality, tierLabel, tierClass, reading;

  if (tokenCount === 0 && erg < 1) {
    personality = 'THE GHOST';
    tierLabel   = 'BARE WALLET';
    tierClass   = 'tier-bare';
    reading = 'The blockchain speaks in hushed tones of this address — a phantom presence, holding almost nothing. Perhaps a new journey is about to begin, or perhaps this wallet holds secrets in other realms. The void is not empty; it is potential.';
  } else if (tokenCount === 0 && erg >= 1) {
    personality = 'THE PURIST';
    tierLabel   = 'ERG ONLY';
    tierClass   = 'tier-dabbler';
    reading = 'ERG and ERG alone. No distractions, no noise — just the pure signal of the native coin. This wallet believes in the foundation before the castle. Strength in simplicity. The oracle sees clarity of vision and diamond conviction.';
  } else if (nftCount > tokenCount * 0.7 && nftCount >= 3) {
    personality = 'THE COLLECTOR';
    tierLabel   = 'NFT HUNTER';
    tierClass   = 'tier-collector';
    reading = 'Art, artifacts, and digital relics fill this wallet like a museum of the blockchain age. Every NFT is a story, a moment frozen in cryptographic amber. The collector understands that value transcends mere numbers — beauty has its own blockchain.';
  } else if (tokenCount >= 15 && diversity.score >= 7) {
    personality = 'THE DEGEN ORACLE';
    tierLabel   = 'FULL DEGEN';
    tierClass   = 'tier-degen';
    reading = 'Chaos theory incarnate. This wallet has touched every corner of the Ergo ecosystem — tokens, NFTs, DeFi artifacts, and unknowable digital relics. The degen path is not reckless; it is a strategy of maximum surface area. Fortune favors the bold experimenter.';
  } else if (erg >= 1000 || whale.score >= 7) {
    personality = 'THE LEVIATHAN';
    tierLabel   = 'WHALE TIER';
    tierClass   = 'tier-whale';
    reading = 'The deep ocean has a new resident. This wallet moves markets with the quiet confidence of accumulated wealth. When the leviathan stirs, the mempool trembles. Great power, great patience — the oracle advises: every whale was once a small fish with relentless faith.';
  } else if (tokenCount >= 5 && tokenCount < 15) {
    personality = 'THE EXPLORER';
    tierLabel   = 'TOKEN EXPLORER';
    tierClass   = 'tier-collector';
    reading = 'Curiosity drives this wallet forward — sampling the ecosystem, touching projects, testing waters. The explorer does not yet know which path leads to the mountain peak, but they are mapping terrain no guide has charted. Discovery is its own reward.';
  } else {
    personality = 'THE INITIATE';
    tierLabel   = 'EARLY JOURNEY';
    tierClass   = 'tier-dabbler';
    reading = 'The journey has begun. Small steps on the Ergo blockchain carry weight beyond their apparent size — every transaction is a declaration of participation in something larger. The oracle sees the seed of greatness in this early-stage wallet. Continue.';
  }

  return { personality, tierLabel, tierClass, reading };
}

// ── Scoring helpers ───────────────────────────────────────────────────────────
function computeDiversity(tokens, erg) {
  if (tokens.length === 0) return { score: erg > 0 ? 1 : 0 };
  const nftRatio    = tokens.filter(t => isNft(t)).length / tokens.length;
  const countScore  = Math.min(tokens.length / 20, 1) * 4; // up to 4pts
  const nftScore    = nftRatio * 3;                         // up to 3pts
  const ergScore    = Math.min(erg / 100, 1) * 3;           // up to 3pts
  return { score: Math.min(countScore + nftScore + ergScore, 10) };
}

function computeWhale(erg, tokens) {
  const score = Math.min(erg / 500, 1) * 10;
  if (score >= 8)  return { label: '🐋 WHALE',    color: '#f59e0b', score };
  if (score >= 5)  return { label: '🦈 SHARK',    color: '#00d4ff', score };
  if (score >= 2)  return { label: '🐬 DOLPHIN',  color: '#10b981', score };
  if (score >= 0.5) return { label: '🐟 FISH',    color: '#64748b', score };
  return             { label: '🦐 SHRIMP',         color: '#475569', score };
}

function calcTypeDiv(tokens) {
  // rough diversity: NFT vs fungible vs unknown
  if (tokens.length === 0) return 0;
  const nfts = tokens.filter(t => isNft(t)).length;
  const fung = tokens.length - nfts;
  if (nfts > 0 && fung > 0) return Math.min((nfts + fung) / 5, 1) * 10;
  return Math.min(tokens.length / 10, 1) * 6;
}

function isNft(t) {
  // Ergo NFTs typically have amount=1 and no decimals
  return (t.amount === 1 || t.amount === '1') && (!t.decimals || t.decimals === 0);
}

function isRare(t) {
  return (t.amount || 0) <= 100 && !isNft(t);
}

// ── Formatting ────────────────────────────────────────────────────────────────
function formatErg(erg) {
  if (erg >= 1000) return (erg / 1000).toFixed(2) + 'K';
  if (erg >= 1)    return erg.toFixed(2);
  return erg.toFixed(4);
}

function formatTokenAmount(amount, decimals) {
  if (!amount) return '0';
  const d = decimals || 0;
  const val = Number(amount) / Math.pow(10, d);
  if (val >= 1e9)  return (val / 1e9).toFixed(2) + 'B';
  if (val >= 1e6)  return (val / 1e6).toFixed(2) + 'M';
  if (val >= 1000) return (val / 1000).toFixed(2) + 'K';
  if (d > 0)       return val.toFixed(Math.min(d, 4));
  return amount.toString();
}

function shortId(id) {
  if (!id) return 'Unknown';
  return id.slice(0, 8) + '...' + id.slice(-6);
}

function sanitize(str) {
  const div = document.createElement('div');
  div.textContent = String(str);
  return div.innerHTML;
}

// ── UI helpers ────────────────────────────────────────────────────────────────
function setLoading(on) {
  if (on) { show(loadingEl); } else { hide(loadingEl); }
  scanBtn.disabled = on;
  scanBtn.textContent = on ? 'SCANNING…' : 'SCAN';
}
function show(el) { el.classList.remove('hidden'); }
function hide(el) { el.classList.add('hidden'); }
function showError(msg) { errorEl.textContent = msg; show(errorEl); }
function hideError() { hide(errorEl); errorEl.textContent = ''; }
