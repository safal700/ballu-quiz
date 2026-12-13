const notesInput = document.getElementById('notes-input');
const notesMeta = document.getElementById('notes-meta');
const clearBtn = document.getElementById('clear-btn');
const generateBtn = document.getElementById('generate-btn');
const btnSpinner = document.getElementById('btn-spinner');
const btnLabel = document.getElementById('btn-label');
const errorMessage = document.getElementById('error-message');
const quizToolbar = document.getElementById('quiz-toolbar');
const progressText = document.getElementById('progress-text');
const progressPercent = document.getElementById('progress-percent');
const progressFill = document.getElementById('progress-fill');
const scoreBanner = document.getElementById('score-banner');
const scoreRing = document.getElementById('score-ring');
const scoreTitle = document.getElementById('score-title');
const scoreValue = document.getElementById('score-value');
const scoreBreakdown = document.getElementById('score-breakdown');
const retakeBtn = document.getElementById('retake-btn');
const quizSection = document.getElementById('quiz-section');
const submitBar = document.getElementById('submit-bar');
const submitBtn = document.getElementById('submit-btn');

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

let currentQuestions = [];
let selectedAnswers = [];
let isSubmitted = false;

function showError(message) {
  errorMessage.textContent = message;
  errorMessage.hidden = false;
}

function clearError() {
  errorMessage.textContent = '';
  errorMessage.hidden = true;
}

function updateNotesMeta() {
  const text = notesInput.value.trim();
  const words = text ? text.split(/\s+/).length : 0;
  notesMeta.textContent = `${words} ${words === 1 ? 'word' : 'words'}`;
  clearBtn.hidden = notesInput.value.length === 0;
}

function updateProgress() {
  const total = currentQuestions.length;
  const answered = selectedAnswers.filter((ans) => ans !== null).length;
  const pct = total > 0 ? Math.round((answered / total) * 100) : 0;
  progressText.textContent = `Answered ${answered} of ${total}`;
  progressPercent.textContent = `${pct}%`;
  progressFill.style.width = `${pct}%`;
}

function renderQuiz() {
  quizSection.innerHTML = '';

  currentQuestions.forEach((item, qIndex) => {
    const card = document.createElement('article');
    card.className = 'quiz-card';

    const cardTop = document.createElement('div');
    cardTop.className = 'card-top';
    const qBadge = document.createElement('span');
    qBadge.className = 'q-badge';
    qBadge.textContent = `Question ${qIndex + 1} of ${currentQuestions.length}`;
    cardTop.appendChild(qBadge);
    card.appendChild(cardTop);

    const title = document.createElement('h2');
    title.className = 'quiz-question';
    title.textContent = item.question;
    card.appendChild(title);

    const list = document.createElement('ul');
    list.className = 'options-list';

    const options = Array.isArray(item.options) ? item.options : [];
    const chosen = selectedAnswers[qIndex];

    options.forEach((optionText, oIndex) => {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'option-btn';
      btn.disabled = isSubmitted;

      const isSelected = chosen === oIndex;
      const isCorrect = oIndex === item.correctIndex;

      if (!isSubmitted && isSelected) {
        btn.classList.add('is-selected');
      } else if (isSubmitted) {
        if (isCorrect) {
          btn.classList.add('is-correct');
        } else if (isSelected && !isCorrect) {
          btn.classList.add('is-wrong');
        }
      }

      const textWrap = document.createElement('span');
      textWrap.className = 'option-text';

      const letter = document.createElement('span');
      letter.className = 'option-letter';
      letter.textContent = OPTION_LETTERS[oIndex] || String(oIndex + 1);

      const label = document.createElement('span');
      label.textContent = optionText;

      textWrap.appendChild(letter);
      textWrap.appendChild(label);
      btn.appendChild(textWrap);

      if (isSubmitted && isCorrect) {
        const badge = document.createElement('span');
        badge.className = 'status-badge correct';
        badge.textContent = 'Correct';
        btn.appendChild(badge);
      } else if (isSubmitted && isSelected && !isCorrect) {
        const badge = document.createElement('span');
        badge.className = 'status-badge wrong';
        badge.textContent = 'Your pick';
        btn.appendChild(badge);
      }

      btn.addEventListener('click', () => {
        if (isSubmitted) return;
        selectedAnswers[qIndex] = oIndex;
        updateProgress();
        renderQuiz();
      });

      li.appendChild(btn);
      list.appendChild(li);
    });

    card.appendChild(list);
    quizSection.appendChild(card);
  });
}

function resetQuizState(questions) {
  currentQuestions = questions;
  selectedAnswers = new Array(questions.length).fill(null);
  isSubmitted = false;

  const hasQuestions = questions.length > 0;
  quizToolbar.hidden = !hasQuestions;
  submitBar.hidden = !hasQuestions;
  scoreBanner.hidden = true;

  updateProgress();
  renderQuiz();
}

notesInput.addEventListener('input', updateNotesMeta);

clearBtn.addEventListener('click', () => {
  notesInput.value = '';
  updateNotesMeta();
  notesInput.focus();
});

generateBtn.addEventListener('click', async () => {
  clearError();
  const notes = notesInput.value.trim();

  if (!notes) {
    showError('Please paste some notes before generating a quiz.');
    notesInput.focus();
    return;
  }

  generateBtn.disabled = true;
  btnSpinner.hidden = false;
  btnLabel.textContent = 'Generating Quiz...';
  quizToolbar.hidden = true;
  scoreBanner.hidden = true;
  submitBar.hidden = true;
  quizSection.innerHTML = '';

  const startMs = Date.now();
  const timerId = setInterval(() => {
    const secs = ((Date.now() - startMs) / 1000).toFixed(1);
    btnLabel.textContent = `Generating... (${secs}s)`;
  }, 200);

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 60000);

  try {
    const response = await fetch('/api/quiz', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ notes }),
      signal: controller.signal,
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Failed to generate quiz.');
    }

    resetQuizState(data.questions || []);
    quizToolbar.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (err) {
    if (err.name === 'AbortError') {
      showError('Request timed out after 60 seconds. Please try again with shorter notes.');
    } else {
      showError(err.message || 'Something went wrong. Please try again.');
    }
  } finally {
    clearInterval(timerId);
    clearTimeout(timeoutId);
    btnSpinner.hidden = true;
    generateBtn.disabled = false;
    btnLabel.textContent = 'Generate Quiz';
  }
});

submitBtn.addEventListener('click', () => {
  if (currentQuestions.length === 0 || isSubmitted) return;

  isSubmitted = true;
  let correct = 0;
  let unanswered = 0;

  currentQuestions.forEach((q, idx) => {
    if (selectedAnswers[idx] === null) {
      unanswered += 1;
    } else if (selectedAnswers[idx] === q.correctIndex) {
      correct += 1;
    }
  });

  const total = currentQuestions.length;
  const wrong = total - correct - unanswered;
  const percent = Math.round((correct / total) * 100);

  scoreRing.textContent = `${percent}%`;
  scoreTitle.textContent =
    percent >= 80 ? 'Great Job!' : percent >= 50 ? 'Good Effort!' : 'Keep Practicing!';
  scoreValue.textContent = `${correct} / ${total} correct`;
  scoreBreakdown.textContent = `${wrong} wrong • ${unanswered} unanswered`;
  scoreBanner.hidden = false;
  submitBar.hidden = true;

  renderQuiz();
  scoreBanner.scrollIntoView({ behavior: 'smooth', block: 'center' });
});

retakeBtn.addEventListener('click', () => {
  resetQuizState(currentQuestions);
  quizToolbar.scrollIntoView({ behavior: 'smooth', block: 'start' });
});

updateNotesMeta();
