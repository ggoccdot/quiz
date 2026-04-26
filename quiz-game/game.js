'use strict';

// ===== 카테고리별 색상 =====
const CATEGORY_COLORS = {
  '한국사':   '#3b82f6',
  '과학':     '#16a34a',
  '지리':     '#ea580c',
  '일반상식': '#7c3aed',
};

// ===== 등급 기준 (정답 수 기준) =====
const GRADES = [
  { min: 8, grade: 'S', message: '완벽합니다! 상식왕 인증! 🏆' },
  { min: 6, grade: 'A', message: '훌륭해요! 거의 다 맞췄네요! 👏' },
  { min: 4, grade: 'B', message: '좋아요! 조금만 더 공부하면 완벽! 📚' },
  { min: 2, grade: 'C', message: '괜찮아요, 한 번 더 도전해봐요! 💪' },
  { min: 0, grade: 'D', message: '아직 공부가 필요해요. 다시 도전! 🔄' },
];

// ===== 로컬 데이터 관리자 =====
class LocalDataManager {
  constructor() {
    this._historyKey = 'quiz_gameHistory';
    this._themeKey   = 'quiz_theme';
  }

  saveResult(result) {
    const history = this.getHistory();
    history.push({ ...result, timestamp: new Date().toISOString() });
    try { localStorage.setItem(this._historyKey, JSON.stringify(history)); } catch {}
  }

  getHistory() {
    try { return JSON.parse(localStorage.getItem(this._historyKey)) || []; } catch { return []; }
  }

  getBestScore() {
    const h = this.getHistory();
    return h.length ? Math.max(...h.map(r => r.totalScore)) : 0;
  }

  getPlayCount() { return this.getHistory().length; }

  getLeaderboard() {
    return [...this.getHistory()].sort((a, b) => b.totalScore - a.totalScore).slice(0, 10);
  }

  getCategoryStats() {
    const stats = {};
    this.getHistory().forEach(r => {
      (r.answers || []).forEach(a => {
        if (!stats[a.category]) stats[a.category] = { correct: 0, total: 0 };
        stats[a.category].total++;
        if (a.correct) stats[a.category].correct++;
      });
    });
    return stats;
  }

  getRecentScores(n = 10) {
    return this.getHistory().slice(-n).map(r => r.totalScore);
  }

  getTheme() {
    try { return localStorage.getItem(this._themeKey) || 'light'; } catch { return 'light'; }
  }

  setTheme(t) { try { localStorage.setItem(this._themeKey, t); } catch {} }
}

const dataManager = new LocalDataManager();

// ===== 게임 상태 =====
const state = {
  questions: [],
  currentIndex: 0,
  score: 0,
  answers: [],  // { question, category, options, selected, answer, correct, explanation }
};

// ===== 화면 전환 =====
function showScreen(id) {
  document.querySelectorAll('.screen').forEach(el => {
    el.style.display = el.id === id ? '' : 'none';
  });
}

// ===== 문제 데이터 (file:// 환경 대응을 위해 인라인 저장) =====
const QUESTIONS_DATA = [
  {
    "id": 1,
    "category": "한국사",
    "question": "고려를 건국한 인물은 누구인가?",
    "options": ["①왕건", "②궁예", "③견훤", "④장보고"],
    "answer": 0,
    "explanation": "왕건은 918년 고려를 건국하고 태조가 되었습니다."
  },
  {
    "id": 2,
    "category": "한국사",
    "question": "조선 시대 세종대왕이 창제한 문자는?",
    "options": ["①이두", "②향찰", "③훈민정음", "④구결"],
    "answer": 2,
    "explanation": "세종대왕은 1443년 훈민정음(한글)을 창제하여 1446년 반포하였습니다."
  },
  {
    "id": 3,
    "category": "과학",
    "question": "물의 화학식은 무엇인가?",
    "options": ["①CO₂", "②H₂O", "③O₂", "④NaCl"],
    "answer": 1,
    "explanation": "물은 수소 원자 2개와 산소 원자 1개로 이루어진 H₂O입니다."
  },
  {
    "id": 4,
    "category": "과학",
    "question": "태양계에서 지름(크기)이 가장 큰 행성은?",
    "options": ["①토성", "②천왕성", "③목성", "④해왕성"],
    "answer": 2,
    "explanation": "목성은 태양계에서 지름이 가장 큰 행성으로, 지구 지름의 약 11배입니다."
  },
  {
    "id": 5,
    "category": "지리",
    "question": "전통적인 측정 기준으로 세계에서 가장 긴 강은?",
    "options": ["①아마존강", "②나일강", "③황하강", "④미시시피강"],
    "answer": 1,
    "explanation": "나일강은 약 6,650km로 전통적인 기준에서 세계에서 가장 긴 강으로 인정됩니다. (일부 측정 방식에서는 아마존강이 더 길다는 연구도 있습니다.)"
  },
  {
    "id": 6,
    "category": "지리",
    "question": "한반도에서 가장 높은 산은?",
    "options": ["①한라산", "②설악산", "③백두산", "④지리산"],
    "answer": 2,
    "explanation": "백두산은 해발 2,744m로 한반도에서 가장 높은 산입니다."
  },
  {
    "id": 7,
    "category": "일반상식",
    "question": "올림픽의 오륜기에서 오륜의 색이 아닌 것은?",
    "options": ["①보라", "②파랑", "③빨강", "④검정"],
    "answer": 0,
    "explanation": "오륜기의 5가지 색은 파랑, 노랑, 검정, 초록, 빨강입니다."
  },
  {
    "id": 8,
    "category": "일반상식",
    "question": "북반구(한국) 기준으로 1년 중 낮이 가장 긴 날은?",
    "options": ["①춘분", "②추분", "③하지", "④동지"],
    "answer": 2,
    "explanation": "하지(6월 21일경)는 북반구에서 태양이 가장 높이 뜨는 날로 낮이 가장 깁니다."
  },
  {
    "id": 9,
    "category": "일반상식",
    "question": "한국 헌법재판소에서 대통령 탄핵 심판을 인용(파면)하기 위해 필요한 최소 찬성 재판관 수는?",
    "options": ["①5명", "②6명", "③7명", "④8명"],
    "answer": 1,
    "explanation": "헌법재판소법 제23조 제2항에 따라 탄핵 심판 인용 결정은 재판관 9인 중 6인 이상의 찬성이 필요합니다."
  },
  {
    "id": 10,
    "category": "한국사",
    "question": "현존하는 세계 최고(最古) 금속활자본으로 유네스코 세계기록유산에 등재된 고려 시대 서적은?",
    "options": ["①팔만대장경", "②직지심체요절", "③동의보감", "④조선왕조실록"],
    "answer": 1,
    "explanation": "직지심체요절은 1377년(고려 우왕 3년) 청주 흥덕사에서 금속활자로 인쇄된 불교 서적으로, 현존하는 세계 최고(最古) 금속활자본입니다. 2001년 유네스코 세계기록유산에 등재되었으며, 구텐베르크 성경(1455년)보다 약 78년 앞섭니다."
  }
];

// ===== 초기화 =====
function init() {
  state.questions = QUESTIONS_DATA;

  document.getElementById('btn-start').addEventListener('click', startGame);
  document.getElementById('btn-restart').addEventListener('click', () => showScreen('screen-title'));
  document.getElementById('btn-leaderboard').addEventListener('click', showLeaderboard);
  document.getElementById('btn-lb-close').addEventListener('click', () => showScreen('screen-title'));
  document.getElementById('btn-lb-play').addEventListener('click', startGame);
  document.getElementById('btn-share').addEventListener('click', shareResult);
  document.getElementById('btn-view-lb').addEventListener('click', showLeaderboard);
  document.getElementById('btn-theme').addEventListener('click', toggleTheme);

  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  applyTheme(dataManager.getTheme());
  updateTitleStats();
  showScreen('screen-title');
}

// ===== 테마 =====
function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme') || 'light';
  const next = current === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  dataManager.setTheme(next);
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  const btn = document.getElementById('btn-theme');
  if (btn) btn.textContent = theme === 'dark' ? '☀️' : '🌙';
}

// ===== 타이틀 화면 통계 업데이트 =====
function updateTitleStats() {
  document.getElementById('info-total').textContent = QUESTIONS_DATA.length;
  document.getElementById('info-max-score').textContent = QUESTIONS_DATA.length * 10;

  const plays = dataManager.getPlayCount();
  const recordEl = document.getElementById('title-record');

  if (plays > 0) {
    recordEl.style.display = '';
    document.getElementById('record-best').textContent = `${dataManager.getBestScore()}점`;
    document.getElementById('record-plays').textContent = `${plays}회`;
  } else {
    recordEl.style.display = 'none';
  }
}

// ===== 리더보드 화면 =====
function showLeaderboard() {
  const records = dataManager.getLeaderboard();
  const lbList = document.getElementById('lb-list');

  if (!records.length) {
    lbList.innerHTML = '<div class="lb-empty">아직 기록이 없습니다.<br>게임을 플레이해 보세요! 🎮</div>';
  } else {
    lbList.innerHTML = records.map((r, i) => {
      const date = new Date(r.timestamp).toLocaleDateString('ko-KR');
      const rankLabel = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i + 1}`;
      return `
        <div class="lb-item${i === 0 ? ' lb-item-top' : ''}">
          <span class="lb-rank">${rankLabel}</span>
          <span class="grade-badge grade-${r.grade}">${r.grade}</span>
          <div class="lb-info">
            <span class="lb-score">${r.totalScore}점</span>
            <span class="lb-detail">${r.correctCount}/${r.totalQuestions}문제 정답 · ${date}</span>
          </div>
        </div>`;
    }).join('');
  }

  fillStats();
  switchTab('tab-rank');
  showScreen('screen-leaderboard');
}

// ===== 통계 탭 채우기 =====
function fillStats() {
  const history = dataManager.getHistory();
  const overview = document.getElementById('stats-overview');

  if (!history.length) {
    overview.innerHTML = '<div class="lb-empty">아직 통계가 없습니다.<br>게임을 플레이해 보세요! 🎮</div>';
    document.getElementById('stats-category').innerHTML = '';
    document.getElementById('stats-trend').innerHTML = '';
    return;
  }

  const plays = history.length;
  const best  = dataManager.getBestScore();
  const avg   = Math.round(history.reduce((s, r) => s + r.totalScore, 0) / plays);

  overview.innerHTML = `
    <div class="stats-grid">
      <div class="stat-card">
        <div class="stat-card-value">${plays}</div>
        <div class="stat-card-label">총 플레이</div>
      </div>
      <div class="stat-card">
        <div class="stat-card-value">${best}</div>
        <div class="stat-card-label">최고 점수</div>
      </div>
      <div class="stat-card">
        <div class="stat-card-value">${avg}</div>
        <div class="stat-card-label">평균 점수</div>
      </div>
    </div>`;

  const catStats = dataManager.getCategoryStats();
  document.getElementById('stats-category').innerHTML = Object.entries(catStats).map(([cat, data]) => {
    const pct   = Math.round((data.correct / data.total) * 100);
    const color = CATEGORY_COLORS[cat] || '#4f46e5';
    return `
      <div class="cat-bar-item">
        <div class="cat-bar-header">
          <span class="cat-bar-name">${cat}</span>
          <span class="cat-bar-pct" style="color:${color}">${pct}% (${data.correct}/${data.total})</span>
        </div>
        <div class="cat-bar-track">
          <div class="cat-bar-fill" style="width:${pct}%;background:${color}"></div>
        </div>
      </div>`;
  }).join('');

  const recent     = dataManager.getRecentScores(10);
  const maxPossible = QUESTIONS_DATA.length * 10;
  const trendEl    = document.getElementById('stats-trend');

  if (recent.length < 2) {
    trendEl.innerHTML = '<div class="lb-empty" style="padding:20px 0">2게임 이상 플레이하면<br>추이가 표시됩니다.</div>';
    return;
  }

  trendEl.innerHTML = `
    <div class="trend-chart">
      ${recent.map(score => {
        const h = Math.max(4, Math.round((score / maxPossible) * 60));
        return `
          <div class="trend-bar-wrap">
            <span class="trend-score">${score}</span>
            <div class="trend-bar" style="height:${h}px"></div>
          </div>`;
      }).join('')}
    </div>`;
}

// ===== 탭 전환 =====
function switchTab(tabId) {
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tabId);
  });
  document.querySelectorAll('.tab-panel').forEach(panel => {
    panel.style.display = panel.id === tabId ? '' : 'none';
  });
}

// ===== 결과 공유 =====
function shareResult() {
  const total        = state.questions.length;
  const correctCount = state.answers.filter(a => a.correct).length;
  const gradeInfo    = GRADES.find(g => correctCount >= g.min) || GRADES[GRADES.length - 1];
  const date         = new Date().toLocaleDateString('ko-KR');
  const text = `🧠 상식 퀴즈 결과\n등급: ${gradeInfo.grade}  점수: ${state.score}점\n정답: ${correctCount}/${total}문제\n${date}`;

  const btn = document.getElementById('btn-share');
  navigator.clipboard.writeText(text).then(() => {
    const orig = btn.textContent;
    btn.textContent = '복사됨! ✓';
    btn.disabled = true;
    setTimeout(() => { btn.textContent = orig; btn.disabled = false; }, 2000);
  }).catch(() => {
    alert('클립보드 복사에 실패했습니다.\n\n' + text);
  });
}

// ===== 게임 시작 =====
function startGame() {
  state.currentIndex = 0;
  state.score = 0;
  state.answers = [];
  showQuestion();
}

// ===== 문제 표시 =====
function showQuestion() {
  const q     = state.questions[state.currentIndex];
  const total = state.questions.length;
  const idx   = state.currentIndex;

  const badgeEl = document.getElementById('quiz-category');
  badgeEl.textContent = q.category;
  badgeEl.style.background = CATEGORY_COLORS[q.category] || '#4f46e5';

  document.getElementById('quiz-progress').textContent = `${idx + 1} / ${total}`;
  document.getElementById('quiz-score').textContent = `${state.score}점`;
  document.getElementById('progress-fill').style.width = `${(idx / total) * 100}%`;
  document.getElementById('quiz-question').textContent = q.question;

  const optsList = document.getElementById('quiz-options');
  optsList.innerHTML = '';
  optsList.classList.remove('locked');

  q.options.forEach((opt, i) => {
    const li = document.createElement('li');
    li.className = 'option-item';
    li.textContent = opt;
    li.addEventListener('click', () => handleAnswer(i));
    optsList.appendChild(li);
  });

  document.getElementById('quiz-feedback').style.display = 'none';
  showScreen('screen-quiz');
}

// ===== 답 처리 =====
function handleAnswer(selectedIndex) {
  const q         = state.questions[state.currentIndex];
  const isCorrect = selectedIndex === q.answer;

  const optsList = document.getElementById('quiz-options');
  optsList.classList.add('locked');
  optsList.querySelectorAll('.option-item').forEach(el => {
    el.style.pointerEvents = 'none';
  });

  const items = optsList.querySelectorAll('.option-item');
  items[selectedIndex].classList.add(isCorrect ? 'option-correct' : 'option-wrong');
  if (!isCorrect) items[q.answer].classList.add('option-correct');

  if (isCorrect) state.score += 10;
  document.getElementById('quiz-score').textContent = `${state.score}점`;

  state.answers.push({
    question:    q.question,
    category:    q.category,
    options:     q.options,
    selected:    selectedIndex,
    answer:      q.answer,
    correct:     isCorrect,
    explanation: q.explanation,
  });

  const feedbackEl   = document.getElementById('quiz-feedback');
  const feedbackText = document.getElementById('quiz-feedback-text');
  feedbackText.textContent = isCorrect ? '정답! +10점 🎉' : `오답 — 정답: ${q.options[q.answer]}`;
  feedbackText.className = `quiz-feedback-text ${isCorrect ? 'correct' : 'wrong'}`;
  document.getElementById('quiz-feedback-explanation').textContent = q.explanation;
  feedbackEl.style.display = '';

  setTimeout(() => {
    state.currentIndex++;
    if (state.currentIndex < state.questions.length) {
      showQuestion();
    } else {
      showResult();
    }
  }, 1800);
}

// ===== 결과 화면 표시 =====
function showResult() {
  const total        = state.questions.length;
  const correctCount = state.answers.filter(a => a.correct).length;
  const maxScore     = total * 10;

  document.getElementById('result-score').textContent = `${state.score} / ${maxScore}`;

  const gradeInfo  = GRADES.find(g => correctCount >= g.min) || GRADES[GRADES.length - 1];
  const gradeBadge = document.getElementById('result-grade-badge');
  gradeBadge.textContent = gradeInfo.grade;
  gradeBadge.className   = `grade-badge grade-${gradeInfo.grade}`;
  document.getElementById('result-grade-message').textContent = gradeInfo.message;

  const prevBest = dataManager.getBestScore();
  dataManager.saveResult({
    totalScore:     state.score,
    correctCount,
    totalQuestions: total,
    grade:          gradeInfo.grade,
    answers:        state.answers,
  });
  const newBestEl = document.getElementById('result-new-best');
  newBestEl.style.display = state.score > prevBest ? '' : 'none';
  updateTitleStats();

  const catStats = {};
  state.answers.forEach(a => {
    if (!catStats[a.category]) catStats[a.category] = { correct: 0, total: 0 };
    catStats[a.category].total++;
    if (a.correct) catStats[a.category].correct++;
  });

  const catEl = document.getElementById('result-category-summary');
  catEl.innerHTML = '';
  Object.entries(catStats).forEach(([cat, data]) => {
    const div   = document.createElement('div');
    div.className = 'cat-summary-item';
    const color = CATEGORY_COLORS[cat] || '#4f46e5';
    div.style.borderLeftColor = color;
    div.innerHTML = `
      <span class="cat-name">${cat}</span>
      <span class="cat-score" style="color:${color}">${data.correct} / ${data.total}</span>
    `;
    catEl.appendChild(div);
  });

  const wrongAnswers   = state.answers.filter(a => !a.correct);
  const reviewTitleEl  = document.getElementById('result-review-title');
  const reviewEl       = document.getElementById('result-review');
  reviewEl.innerHTML   = '';

  if (wrongAnswers.length > 0) {
    reviewTitleEl.style.display = '';
    wrongAnswers.forEach(a => {
      const div = document.createElement('div');
      div.className = 'review-item';
      div.innerHTML = `
        <p class="review-question">${a.question}</p>
        <p class="review-answer">✅ 정답: ${a.options[a.answer]}</p>
        <p class="review-explanation">${a.explanation}</p>
      `;
      reviewEl.appendChild(div);
    });
  } else {
    reviewTitleEl.style.display = 'none';
  }

  showScreen('screen-result');
}

// ===== 진입점 =====
document.addEventListener('DOMContentLoaded', init);
