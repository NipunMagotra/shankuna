// ========================================
// shanks_ttv Chat Analytics — App Logic
// ========================================

let chatData = null;
let searchIndex = null;

// ========== DATA LOADING ==========
async function loadData() {
    try {
        const [dataRes, searchRes] = await Promise.all([
            fetch('chat_data.json'),
            fetch('search_index.json')
        ]);
        chatData = await dataRes.json();
        searchIndex = await searchRes.json();
        
        renderAll();
        hideLoading();
    } catch (err) {
        console.error('Failed to load data:', err);
        document.getElementById('loadingOverlay').innerHTML = `
            <div style="text-align:center; color: var(--text-secondary);">
                <p style="font-size:48px; margin-bottom:16px;">⚠️</p>
                <p style="font-size:16px; font-weight:600;">Failed to load data</p>
                <p style="font-size:13px; margin-top:8px; opacity:0.6;">Make sure chat_data.json and search_index.json are in the same directory.</p>
            </div>
        `;
    }
}

function hideLoading() {
    setTimeout(() => {
        document.getElementById('loadingOverlay').classList.add('hidden');
    }, 600);
}

// ========== NUMBER FORMATTING ==========
function formatNumber(n) {
    if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M';
    if (n >= 1000) return (n / 1000).toFixed(1) + 'K';
    return n.toLocaleString();
}

function formatNumberFull(n) {
    return n.toLocaleString();
}

// ========== RENDER ALL ==========
function renderAll() {
    renderStats();
    renderPodium();
    renderLeaderboard();
    renderEmotes();
    renderWords();
    setupSearch();
    setupTabs();
}

// ========== STATS ==========
function renderStats() {
    const s = chatData.stats;
    animateCounter('totalMessages', s.totalMessages);
    animateCounter('totalStreams', s.totalStreams);
    animateCounter('uniqueChatters', s.uniqueChatters);
    animateCounter('avgPerStream', Math.round(s.totalMessages / s.totalStreams));
}

function animateCounter(elementId, target) {
    const el = document.getElementById(elementId);
    const duration = 1500;
    const start = performance.now();

    function update(now) {
        const elapsed = now - start;
        const progress = Math.min(elapsed / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3); // ease-out cubic
        const current = Math.round(eased * target);
        el.textContent = formatNumber(current);
        if (progress < 1) requestAnimationFrame(update);
        else el.textContent = formatNumber(target);
    }
    requestAnimationFrame(update);
}

// ========== PODIUM (Top 3) ==========
function renderPodium() {
    const top3 = chatData.topChatters.slice(0, 3);
    const podium = document.getElementById('podium');
    
    const medals = ['🥇', '🥈', '🥉'];
    const classes = ['gold', 'silver', 'bronze'];

    podium.innerHTML = top3.map((user, i) => `
        <div class="podium-card ${classes[i]} animate-in" style="animation-delay: ${i * 0.15}s">
            <div class="podium-rank">${medals[i]} #${i + 1}</div>
            <div class="podium-name">${escapeHtml(user.name)}</div>
            <div class="podium-count">${formatNumber(user.count)}</div>
            <div class="podium-label">messages</div>
        </div>
    `).join('');
}

// ========== LEADERBOARD ==========
function renderLeaderboard() {
    const users = chatData.topChatters.slice(3, 50);
    const maxCount = chatData.topChatters[0].count;
    const list = document.getElementById('leaderboardList');

    list.innerHTML = users.map((user, i) => {
        const rank = i + 4;
        const barWidth = (user.count / maxCount) * 100;
        return `
            <div class="lb-row animate-in" style="animation-delay: ${Math.min(i * 0.03, 0.8)}s">
                <div class="lb-rank">#${rank}</div>
                <div class="lb-name">${escapeHtml(user.name)}</div>
                <div class="lb-count">${formatNumber(user.count)}</div>
                <div class="lb-bar">
                    <div class="lb-bar-fill" style="width: ${barWidth}%"></div>
                </div>
            </div>
        `;
    }).join('');
}

// ========== EMOTES ==========
function renderEmotes() {
    const grid = document.getElementById('emotesGrid');
    const emotes = chatData.topEmotes;

    if (!emotes || emotes.length === 0) {
        grid.innerHTML = `
            <div style="grid-column: 1/-1; text-align:center; padding:60px 20px; color: var(--text-tertiary);">
                <p style="font-size:40px; margin-bottom:12px;">🤷</p>
                <p>No emote data detected</p>
            </div>
        `;
        return;
    }

    grid.innerHTML = emotes.map((emote, i) => `
        <div class="emote-card animate-in" 
             style="animation-delay: ${Math.min(i * 0.05, 0.8)}s"
             onclick="searchWord('${escapeAttr(emote.emote)}')"
             title="Click to search">
            <div class="emote-rank">#${i + 1}</div>
            <div class="emote-name">${escapeHtml(emote.emote)}</div>
            <div class="emote-count">${formatNumber(emote.count)}</div>
            <div class="emote-label">uses</div>
        </div>
    `).join('');
}

// ========== WORDS ==========
function renderWords() {
    const container = document.getElementById('wordsCloud');
    const words = chatData.topWords;
    const maxCount = words[0]?.count || 1;

    container.innerHTML = words.map((word, i) => {
        const barWidth = (word.count / maxCount) * 100;
        return `
            <div class="word-row animate-in" 
                 style="animation-delay: ${Math.min(i * 0.02, 0.6)}s; cursor: pointer;"
                 onclick="searchWord('${escapeAttr(word.word)}')"
                 title="Click to search">
                <div class="word-rank">#${i + 1}</div>
                <div class="word-text">${escapeHtml(word.word)}</div>
                <div class="word-count">${formatNumber(word.count)}</div>
                <div class="word-bar">
                    <div class="word-bar-fill" style="width: ${barWidth}%"></div>
                </div>
            </div>
        `;
    }).join('');
}

// ========== SEARCH ==========
function setupSearch() {
    const input = document.getElementById('searchInput');
    const btn = document.getElementById('searchBtn');

    btn.addEventListener('click', () => performSearch(input.value));
    input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') performSearch(input.value);
    });
}

function searchWord(word) {
    switchTab('tab-search');
    document.getElementById('searchInput').value = word;
    performSearch(word);
}

function performSearch(query) {
    const results = document.getElementById('searchResults');
    query = query.trim().toLowerCase();

    if (!query) {
        results.innerHTML = `
            <div class="search-placeholder">
                <span class="search-placeholder-icon">✨</span>
                <p>Type a word to discover who uses it most</p>
            </div>
        `;
        return;
    }

    // Search in the index
    const entry = searchIndex[query];

    if (!entry) {
        // Try partial match
        const partialMatches = Object.keys(searchIndex)
            .filter(w => w.includes(query))
            .sort((a, b) => searchIndex[b].total - searchIndex[a].total)
            .slice(0, 10);

        if (partialMatches.length === 0) {
            results.innerHTML = `
                <div class="search-no-results">
                    <span class="no-result-icon">🔍</span>
                    <p>No results found for "<strong>${escapeHtml(query)}</strong>"</p>
                    <p style="font-size:13px; margin-top:8px; opacity:0.5;">Try a different word</p>
                </div>
            `;
            return;
        }

        // Show partial matches
        results.innerHTML = `
            <div class="search-result-header">
                <div class="search-result-word">Similar words</div>
                <div class="search-result-total">No exact match for "<strong>${escapeHtml(query)}</strong>", but found similar</div>
            </div>
            <div class="search-top-users">
                ${partialMatches.map((word, i) => `
                    <div class="search-user-row" style="cursor:pointer" onclick="searchWord('${escapeAttr(word)}')">
                        <div class="search-user-rank">#${i + 1}</div>
                        <div class="search-user-name">${escapeHtml(word)}</div>
                        <div class="search-user-count">${formatNumber(searchIndex[word].total)}</div>
                        <div class="search-user-label">uses</div>
                    </div>
                `).join('')}
            </div>
        `;
        return;
    }

    // Exact match found
    const top5 = entry.top5;

    results.innerHTML = `
        <div class="search-result-header animate-in">
            <div class="search-result-word">"${escapeHtml(query)}"</div>
            <div class="search-result-total">Used <strong>${formatNumberFull(entry.total)}</strong> times across all streams</div>
        </div>
        <div class="search-top-users">
            ${top5.length > 0 ? top5.map((user, i) => `
                <div class="search-user-row animate-in" style="animation-delay: ${i * 0.1}s">
                    <div class="search-user-rank">#${i + 1}</div>
                    <div class="search-user-name">${escapeHtml(user[0])}</div>
                    <div class="search-user-count">${formatNumberFull(user[1])}</div>
                    <div class="search-user-label">times</div>
                </div>
            `).join('') : '<p style="text-align:center; color:var(--text-tertiary); padding:20px;">No user data available</p>'}
        </div>
    `;
}





// ========== TABS PRESENTER ==========
function setupTabs() {
    const tabs = document.querySelectorAll('.nav-tab');
    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            const tabId = tab.dataset.tab;
            switchTab(tabId);
        });
    });
}

function switchTab(tabId) {
    // Update tab buttons active state
    document.querySelectorAll('.nav-tab').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tab === tabId);
    });

    // Update tab panes active state
    document.querySelectorAll('.tab-pane').forEach(pane => {
        pane.classList.toggle('active', pane.id === tabId);
    });
}

// ========== UTILITIES ==========
function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

function escapeAttr(str) {
    return str.replace(/'/g, "\\'").replace(/"/g, '&quot;');
}

// ========== INIT ==========
document.addEventListener('DOMContentLoaded', loadData);
