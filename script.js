// Enhanced Quiz Application with Advanced Features
class AdvancedQuizApp {
    constructor() {
        // Quiz State
        this.questions = [];
        this.currentQuestionIndex = 0;
        this.score = 0;
        this.userAnswers = [];
        this.quizSettings = {
            questionCount: 20,
            timerSeconds: 0,
            negativeMarking: false,
            shuffleQuestions: true,
            shuffleOptions: true,
            instantFeedback: true,
            categoryFilter: 'all'
        };
        
        // Quiz Session State
        this.isQuizActive = false;
        this.isPaused = false;
        this.startTime = null;
        this.pausedTime = 0;
        this.questionTimer = null;
        this.sessionId = Date.now();
        
        // Enhanced Features
        this.streakCount = 0;
        this.bestStreak = 0;
        this.timeBonus = 0;
        this.difficultyMultiplier = 1;
        this.quickAnswerBonus = 0;
        
        this.init();
    }

    async init() {
        await this.loadQuestions();
        this.loadSavedSession();
        this.setupEventListeners();
        this.showSettings();
        this.updateUI();
    }

    async loadQuestions() {
        try {
            const response = await fetch('questions.json');
            if (!response.ok) throw new Error('Failed to load questions');
            this.questions = await response.json();
            console.log(`✅ Loaded ${this.questions.length} questions`);
        } catch (error) {
            console.error('❌ Error loading questions:', error);
            this.questions = this.getFallbackQuestions();
        }
    }

    getFallbackQuestions() {
        return [
            {
                "question": "Salary appears under which head?",
                "options": ["P&L Debit side", "P&L Credit side", "Balance Sheet Asset", "Balance Sheet Liability"],
                "answer": "P&L Debit side",
                "category": "Profit & Loss",
                "difficulty": "easy"
            },
            {
                "question": "Share Capital is shown under?",
                "options": ["Shareholders' Funds", "Current Liabilities", "Reserves & Surplus", "Fixed Assets"],
                "answer": "Shareholders' Funds",
                "category": "Balance Sheet",
                "difficulty": "medium"
            }
        ];
    }

    setupEventListeners() {
        // Settings
        document.getElementById('start-quiz-btn')?.addEventListener('click', () => this.startNewQuiz());
        document.getElementById('continue-quiz-btn')?.addEventListener('click', () => this.continueQuiz());
        
        // Quiz Controls
        document.getElementById('next-btn')?.addEventListener('click', () => this.nextQuestion());
        document.getElementById('pause-btn')?.addEventListener('click', () => this.pauseQuiz());
        document.getElementById('skip-btn')?.addEventListener('click', () => this.skipQuestion());
        document.getElementById('stop-quiz-btn')?.addEventListener('click', () => this.stopQuiz());
        
        // Pause Controls
        document.getElementById('resume-btn')?.addEventListener('click', () => this.resumeQuiz());
        document.getElementById('save-exit-btn')?.addEventListener('click', () => this.saveAndExit());
        
        // Complete Actions
        document.getElementById('view-results-btn')?.addEventListener('click', () => this.viewResults());
        document.getElementById('review-answers-btn')?.addEventListener('click', () => this.showReviewMode());
        document.getElementById('new-quiz-btn')?.addEventListener('click', () => this.resetToSettings());
        
        // Review Mode
        document.getElementById('back-to-home-btn')?.addEventListener('click', () => this.resetToSettings());
        
        // Settings inputs
        document.getElementById('custom-question-count')?.addEventListener('change', (e) => {
            this.quizSettings.questionCount = Math.max(1, parseInt(e.target.value) || 20);
        });
        
        document.getElementById('timer-seconds')?.addEventListener('change', (e) => {
            this.quizSettings.timerSeconds = Math.max(0, parseInt(e.target.value) || 0);
        });
        
        // Checkboxes
        const checkboxes = ['negative-marking', 'shuffle-questions', 'shuffle-options', 'instant-feedback'];
        checkboxes.forEach(id => {
            const element = document.getElementById(id);
            if (element) {
                element.addEventListener('change', (e) => {
                    const settingKey = id.replace('-', '').replace('-', '');
                    this.quizSettings[settingKey.charAt(0).toLowerCase() + settingKey.slice(1)] = e.target.checked;
                });
            }
        });
        
        document.getElementById('category-filter')?.addEventListener('change', (e) => {
            this.quizSettings.categoryFilter = e.target.value;
        });
    }

    loadSavedSession() {
        const savedSession = localStorage.getItem('currentQuizSession');
        if (savedSession) {
            try {
                const session = JSON.parse(savedSession);
                if (session.isActive) {
                    this.showContinueOption(session);
                }
            } catch (error) {
                console.error('Error loading saved session:', error);
                localStorage.removeItem('currentQuizSession');
            }
        }
    }

    showContinueOption(session) {
        document.getElementById('continue-quiz-btn').style.display = 'block';
        document.getElementById('start-quiz-btn').textContent = '🆕 New Quiz';
        
        // Show session info
        const infoDiv = document.createElement('div');
        infoDiv.className = 'continue-info';
        infoDiv.innerHTML = `
            <div class="continue-session">
                <h4>📋 Resume Previous Quiz</h4>
                <p>Progress: ${session.currentQuestionIndex}/${session.totalQuestions}</p>
                <p>Score: ${session.score} points</p>
                <p>Time: ${this.formatTime(session.elapsedTime || 0)}</p>
            </div>
        `;
        document.getElementById('settings-panel').appendChild(infoDiv);
    }

    startNewQuiz() {
        localStorage.removeItem('currentQuizSession');
        this.prepareQuiz();
        this.initializeQuizSession();
        this.startQuiz();
    }

    continueQuiz() {
        const savedSession = localStorage.getItem('currentQuizSession');
        if (savedSession) {
            const session = JSON.parse(savedSession);
            this.restoreSession(session);
            this.startQuiz();
        }
    }

    prepareQuiz() {
        // Filter questions by category
        let filteredQuestions = [...this.questions];
        if (this.quizSettings.categoryFilter !== 'all') {
            filteredQuestions = filteredQuestions.filter(q => q.category === this.quizSettings.categoryFilter);
        }
        
        // Shuffle questions if enabled
        if (this.quizSettings.shuffleQuestions) {
            filteredQuestions = this.shuffleArray(filteredQuestions);
        }
        
        // Limit question count
        const questionCount = Math.min(this.quizSettings.questionCount, filteredQuestions.length);
        this.questions = filteredQuestions.slice(0, questionCount);
        
        // Shuffle options if enabled
        if (this.quizSettings.shuffleOptions) {
            this.questions.forEach(question => {
                const correctAnswer = question.answer;
                question.options = this.shuffleArray([...question.options]);
                question.answer = correctAnswer; // Keep original answer
            });
        }
    }

    initializeQuizSession() {
        this.currentQuestionIndex = 0;
        this.score = 0;
        this.userAnswers = [];
        this.streakCount = 0;
        this.bestStreak = 0;
        this.startTime = Date.now();
        this.pausedTime = 0;
        this.isQuizActive = true;
        this.isPaused = false;
    }

    restoreSession(session) {
        this.currentQuestionIndex = session.currentQuestionIndex;
        this.score = session.score;
        this.userAnswers = session.userAnswers || [];
        this.streakCount = session.streakCount || 0;
        this.bestStreak = session.bestStreak || 0;
        this.startTime = session.startTime;
        this.pausedTime = session.pausedTime || 0;
        this.questions = session.questions || this.questions;
        this.quizSettings = { ...this.quizSettings, ...session.quizSettings };
        this.isQuizActive = true;
        this.isPaused = false;
    }

    startQuiz() {
        this.hideAllSections();
        document.getElementById('quiz-interface').style.display = 'block';
        this.displayQuestion();
        this.saveSession();
    }

    displayQuestion() {
        if (this.currentQuestionIndex >= this.questions.length) {
            this.completeQuiz();
            return;
        }

        const question = this.questions[this.currentQuestionIndex];
        this.updateProgress();
        this.displayQuestionContent(question);
        this.createOptions(question);
        this.startQuestionTimer();
        this.updateDifficulty(question);
        
        // Hide next button initially
        document.getElementById('next-btn').style.display = 'none';
        
        // Animation
        document.getElementById('question-card').classList.add('fade-in');
    }

    updateProgress() {
        const current = this.currentQuestionIndex + 1;
        const total = this.questions.length;
        const percentage = Math.round((current / total) * 100);
        
        document.getElementById('question-counter').textContent = `Q${current}/${total}`;
        document.getElementById('progress-fill').style.width = `${percentage}%`;
        document.getElementById('progress-percentage').textContent = `${percentage}%`;
        document.getElementById('live-score').textContent = `Score: ${this.score}`;
        
        // Show score multiplier if active
        const multiplierEl = document.getElementById('score-multiplier');
        if (this.streakCount >= 3) {
            multiplierEl.textContent = `×${Math.min(Math.floor(this.streakCount / 3) + 1, 5)}`;
            multiplierEl.style.display = 'block';
        } else {
            multiplierEl.style.display = 'none';
        }
    }

    displayQuestionContent(question) {
        document.getElementById('category-badge').textContent = question.category;
        document.getElementById('question-text').textContent = question.question;
    }

    createOptions(question) {
        const container = document.getElementById('options-container');
        container.innerHTML = '';
        
        question.options.forEach((option, index) => {
            const optionDiv = document.createElement('div');
            optionDiv.className = 'option-card';
            optionDiv.innerHTML = `
                <div class="option-content">
                    <span class="option-letter">${String.fromCharCode(65 + index)}</span>
                    <span class="option-text">${option}</span>
                </div>
            `;
            optionDiv.addEventListener('click', () => this.selectOption(index, optionDiv, option));
            container.appendChild(optionDiv);
        });
    }

    selectOption(selectedIndex, optionElement, selectedAnswer) {
        if (!this.isQuizActive || this.isPaused) return;
        
        const question = this.questions[this.currentQuestionIndex];
        const isCorrect = selectedAnswer === question.answer;
        const responseTime = this.stopQuestionTimer();
        
        // Calculate points with advanced scoring
        const points = this.calculatePoints(isCorrect, responseTime, question);
        
        // Update score and streak
        if (isCorrect) {
            this.score += points;
            this.streakCount++;
            this.bestStreak = Math.max(this.bestStreak, this.streakCount);
        } else {
            if (this.quizSettings.negativeMarking) {
                this.score = Math.max(0, this.score - 2);
            }
            this.streakCount = 0;
        }
        
        // Visual feedback
        if (this.quizSettings.instantFeedback) {
            this.showAnswerFeedback(selectedIndex, question, points, responseTime);
        }
        
        // Store answer
        this.userAnswers.push({
            question: question.question,
            category: question.category,
            userAnswer: selectedAnswer,
            correctAnswer: question.answer,
            isCorrect: isCorrect,
            responseTime: responseTime,
            points: points,
            options: [...question.options],
            skipped: false
        });
        
        this.updateProgress();
        document.getElementById('next-btn').style.display = 'block';
        this.saveSession();
    }

    calculatePoints(isCorrect, responseTime, question) {
        if (!isCorrect) return 0;
        
        let basePoints = 10;
        let multiplier = 1;
        
        // Streak bonus
        if (this.streakCount >= 3) {
            multiplier += Math.min(Math.floor(this.streakCount / 3) * 0.5, 2);
        }
        
        // Speed bonus (if timer is active)
        if (this.quizSettings.timerSeconds > 0 && responseTime < this.quizSettings.timerSeconds / 2) {
            multiplier += 0.5;
        }
        
        // Difficulty bonus
        const difficulty = question.difficulty || 'medium';
        const difficultyBonus = { easy: 1, medium: 1.2, hard: 1.5 };
        multiplier *= difficultyBonus[difficulty];
        
        return Math.round(basePoints * multiplier);
    }

    showAnswerFeedback(selectedIndex, question, points, responseTime) {
        const options = document.querySelectorAll('.option-card');
        
        // Disable all options
        options.forEach(opt => opt.style.pointerEvents = 'none');
        
        // Highlight correct and incorrect answers
        options.forEach((opt, index) => {
            const optionText = opt.querySelector('.option-text').textContent;
            if (optionText === question.answer) {
                opt.classList.add('correct');
            } else if (index === selectedIndex && optionText !== question.answer) {
                opt.classList.add('incorrect');
            }
        });
        
        // Show feedback message
        this.showFeedbackMessage(points, responseTime);
    }

    showFeedbackMessage(points, responseTime) {
        const feedbackDiv = document.createElement('div');
        feedbackDiv.className = 'feedback-message';
        
        let message = '';
        if (points > 0) {
            message = `✅ Correct! +${points} points`;
            if (responseTime < 5) message += ' 🚀 Lightning fast!';
            if (this.streakCount >= 3) message += ` 🔥 ${this.streakCount} streak!`;
        } else {
            message = '❌ Incorrect';
            if (this.quizSettings.negativeMarking) message += ' (-2 points)';
        }
        
        feedbackDiv.innerHTML = `<div class="feedback-content">${message}</div>`;
        document.getElementById('question-card').appendChild(feedbackDiv);
        
        setTimeout(() => feedbackDiv.remove(), 3000);
    }

    startQuestionTimer() {
        if (this.quizSettings.timerSeconds === 0) {
            document.getElementById('timer-display').style.display = 'none';
            return;
        }
        
        document.getElementById('timer-display').style.display = 'block';
        let timeLeft = this.quizSettings.timerSeconds;
        this.questionStartTime = Date.now();
        
        const updateTimer = () => {
            if (!this.isQuizActive || this.isPaused) return;
            
            document.getElementById('timer-display').textContent = `⏱️ ${timeLeft}`;
            
            // Color coding for urgency
            const timerEl = document.getElementById('timer-display');
            if (timeLeft <= 5) {
                timerEl.style.color = '#dc3545';
                timerEl.style.animation = 'pulse 1s infinite';
            } else if (timeLeft <= 10) {
                timerEl.style.color = '#ffc107';
            } else {
                timerEl.style.color = '#28a745';
                timerEl.style.animation = 'none';
            }
            
            if (timeLeft <= 0) {
                this.timeUp();
                return;
            }
            
            timeLeft--;
            this.questionTimer = setTimeout(updateTimer, 1000);
        };
        
        updateTimer();
    }

    stopQuestionTimer() {
        if (this.questionTimer) {
            clearTimeout(this.questionTimer);
            this.questionTimer = null;
        }
        
        if (this.questionStartTime) {
            const responseTime = (Date.now() - this.questionStartTime) / 1000;
            return Math.round(responseTime);
        }
        return 0;
    }

    timeUp() {
        // Auto-skip when time runs out
        this.skipQuestion(true);
    }

    skipQuestion(timeUp = false) {
        const question = this.questions[this.currentQuestionIndex];
        
        // Store skipped answer
        this.userAnswers.push({
            question: question.question,
            category: question.category,
            userAnswer: timeUp ? 'Time Up' : 'Skipped',
            correctAnswer: question.answer,
            isCorrect: false,
            responseTime: timeUp ? this.quizSettings.timerSeconds : 0,
            points: 0,
            options: [...question.options],
            skipped: true
        });
        
        this.streakCount = 0; // Reset streak
        this.nextQuestion();
    }

    nextQuestion() {
        this.stopQuestionTimer();
        this.currentQuestionIndex++;
        
        if (this.currentQuestionIndex < this.questions.length) {
            this.displayQuestion();
        } else {
            this.completeQuiz();
        }
    }

    pauseQuiz() {
        this.isPaused = true;
        this.pausedStartTime = Date.now();
        this.stopQuestionTimer();
        this.showPauseScreen();
        this.saveSession();
    }

    showPauseScreen() {
        this.hideAllSections();
        document.getElementById('pause-screen').style.display = 'block';
        
        // Update pause statistics
        document.getElementById('pause-score').textContent = this.score;
        document.getElementById('pause-progress').textContent = `${this.currentQuestionIndex}/${this.questions.length}`;
        document.getElementById('pause-time').textContent = this.formatTime(this.getElapsedTime());
    }

    resumeQuiz() {
        if (this.pausedStartTime) {
            this.pausedTime += Date.now() - this.pausedStartTime;
        }
        this.isPaused = false;
        this.isQuizActive = true;
        
        this.hideAllSections();
        document.getElementById('quiz-interface').style.display = 'block';
        this.displayQuestion();
    }

    stopQuiz() {
        if (confirm('Are you sure you want to stop the quiz? Your progress will be saved.')) {
            this.saveAndExit();
        }
    }

    saveAndExit() {
        this.isQuizActive = false;
        this.saveSession();
        this.showPartialResults();
    }

    showPartialResults() {
        // Save partial results
        const partialResult = {
            date: new Date().toISOString(),
            score: this.score,
            maxScore: this.userAnswers.length * 10,
            percentage: this.userAnswers.length > 0 ? Math.round((this.score / (this.userAnswers.length * 10)) * 100) : 0,
            questionsAnswered: this.userAnswers.length,
            totalQuestions: this.questions.length,
            isPartial: true,
            timeTaken: this.formatTime(this.getElapsedTime()),
            categoryPerformance: this.calculateCategoryPerformance(),
            answers: this.userAnswers,
            bestStreak: this.bestStreak
        };
        
        this.saveResult(partialResult);
        this.viewResults();
    }

    completeQuiz() {
        this.isQuizActive = false;
        this.stopQuestionTimer();
        
        const finalResult = {
            date: new Date().toISOString(),
            score: this.score,
            maxScore: this.questions.length * 10,
            percentage: Math.round((this.score / (this.questions.length * 10)) * 100),
            questionsAnswered: this.questions.length,
            totalQuestions: this.questions.length,
            isPartial: false,
            timeTaken: this.formatTime(this.getElapsedTime()),
            categoryPerformance: this.calculateCategoryPerformance(),
            answers: this.userAnswers,
            bestStreak: this.bestStreak,
            correct: this.userAnswers.filter(a => a.isCorrect).length,
            incorrect: this.userAnswers.filter(a => !a.isCorrect && !a.skipped).length,
            skipped: this.userAnswers.filter(a => a.skipped).length
        };
        
        this.saveResult(finalResult);
        this.showQuizComplete(finalResult);
        
        // Clear saved session
        localStorage.removeItem('currentQuizSession');
    }

    showQuizComplete(result) {
        this.hideAllSections();
        document.getElementById('quiz-complete').style.display = 'block';
        
        // Update completion screen
        document.getElementById('final-percentage').textContent = result.percentage + '%';
        document.getElementById('final-score-text').textContent = `${result.score}/${result.maxScore} Points`;
        document.getElementById('final-accuracy').textContent = `${result.correct}/${result.questionsAnswered} Correct`;
        document.getElementById('final-time').textContent = `Time: ${result.timeTaken}`;
        
        // Performance badge
        const badge = this.getPerformanceBadge(result.percentage);
        document.getElementById('performance-badge').innerHTML = badge;
        
        // Celebration animation
        this.triggerCelebration(result.percentage);
    }

    getPerformanceBadge(percentage) {
        if (percentage >= 95) {
            return '<div class="badge master">🏆 MASTER</div><p>Outstanding performance! You\'ve mastered this topic!</p>';
        } else if (percentage >= 85) {
            return '<div class="badge excellent">🥇 EXCELLENT</div><p>Great job! You\'re performing excellently!</p>';
        } else if (percentage >= 70) {
            return '<div class="badge good">🥈 GOOD</div><p>Good work! You\'re on the right track!</p>';
        } else if (percentage >= 50) {
            return '<div class="badge average">🥉 AVERAGE</div><p>Keep practicing! You can do better!</p>';
        } else {
            return '<div class="badge beginner">📚 BEGINNER</div><p>Don\'t worry! Keep learning and practicing!</p>';
        }
    }

    triggerCelebration(percentage) {
        if (percentage >= 80) {
            // Create confetti effect for high scores
            this.createConfetti();
        }
    }

    createConfetti() {
        const colors = ['#667eea', '#764ba2', '#28a745', '#ffc107', '#dc3545'];
        const confettiContainer = document.createElement('div');
        confettiContainer.className = 'confetti-container';
        document.body.appendChild(confettiContainer);
        
        for (let i = 0; i < 50; i++) {
            setTimeout(() => {
                const confetti = document.createElement('div');
                confetti.className = 'confetti';
                confetti.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
                confetti.style.left = Math.random() * 100 + '%';
                confetti.style.animationDelay = Math.random() * 3 + 's';
                confettiContainer.appendChild(confetti);
                
                setTimeout(() => confetti.remove(), 3000);
            }, i * 50);
        }
        
        setTimeout(() => confettiContainer.remove(), 4000);
    }

    saveSession() {
        const sessionData = {
            sessionId: this.sessionId,
            currentQuestionIndex: this.currentQuestionIndex,
            score: this.score,
            userAnswers: this.userAnswers,
            streakCount: this.streakCount,
            bestStreak: this.bestStreak,
            startTime: this.startTime,
            pausedTime: this.pausedTime,
            questions: this.questions,
            quizSettings: this.quizSettings,
            isActive: this.isQuizActive,
            totalQuestions: this.questions.length,
            elapsedTime: this.getElapsedTime()
        };
        
        localStorage.setItem('currentQuizSession', JSON.stringify(sessionData));
    }

    saveResult(result) {
        const results = JSON.parse(localStorage.getItem('quizResults') || '[]');
        results.push(result);
        
        // Keep only last 20 results
        if (results.length > 20) {
            results.splice(0, results.length - 20);
        }
        
        localStorage.setItem('quizResults', JSON.stringify(results));
        
        // Also save as current session for results page
        localStorage.setItem('currentQuizSession', JSON.stringify({
            ...result,
            userAnswers: this.userAnswers
        }));
    }

    calculateCategoryPerformance() {
        const categories = {};
        
        this.userAnswers.forEach(answer => {
            if (!categories[answer.category]) {
                categories[answer.category] = { correct: 0, total: 0 };
            }
            categories[answer.category].total++;
            if (answer.isCorrect) {
                categories[answer.category].correct++;
            }
        });
        
        return categories;
    }

    getElapsedTime() {
        if (!this.startTime) return 0;
        const currentTime = this.isPaused ? this.pausedStartTime : Date.now();
        return Math.floor((currentTime - this.startTime - this.pausedTime) / 1000);
    }

    formatTime(seconds) {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }

    updateDifficulty(question) {
        const difficulty = question.difficulty || 'medium';
        const stars = { easy: '⭐', medium: '⭐⭐', hard: '⭐⭐⭐' };
        document.getElementById('difficulty-indicator').innerHTML = 
            `<span class="difficulty-stars">${stars[difficulty]}</span>`;
    }

    showReviewMode() {
        this.hideAllSections();
        document.getElementById('review-mode').style.display = 'block';
        this.displayReviewQuestions();
    }

    displayReviewQuestions(filter = 'all') {
        const container = document.getElementById('review-questions');
        container.innerHTML = '';
        
        let answersToShow = this.userAnswers;
        
        // Apply filter
        switch (filter) {
            case 'correct':
                answersToShow = this.userAnswers.filter(a => a.isCorrect);
                break;
            case 'incorrect':
                answersToShow = this.userAnswers.filter(a => !a.isCorrect && !a.skipped);
                break;
            case 'skipped':
                answersToShow = this.userAnswers.filter(a => a.skipped);
                break;
        }
        
        answersToShow.forEach((answer, index) => {
            const reviewDiv = document.createElement('div');
            reviewDiv.className = `review-item ${answer.isCorrect ? 'correct' : answer.skipped ? 'skipped' : 'incorrect'}`;
            
            reviewDiv.innerHTML = `
                <div class="review-header">
                    <span class="review-number">Q${this.userAnswers.indexOf(answer) + 1}</span>
                    <span class="review-category">${answer.category}</span>
                    <span class="review-status">${answer.isCorrect ? '✅' : answer.skipped ? '⏭️' : '❌'}</span>
                </div>
                <h4 class="review-question">${answer.question}</h4>
                <div class="review-answers">
                    <div class="review-answer user ${answer.isCorrect ? 'correct' : 'incorrect'}">
                        <strong>Your Answer:</strong> ${answer.userAnswer}
                        ${answer.points ? `<span class="points">+${answer.points} pts</span>` : ''}
                    </div>
                    <div class="review-answer correct-answer">
                        <strong>Correct Answer:</strong> ${answer.correctAnswer}
                    </div>
                    ${answer.responseTime ? `<div class="review-time">Response time: ${answer.responseTime}s</div>` : ''}
                </div>
            `;
            
            container.appendChild(reviewDiv);
        });
        
        if (answersToShow.length === 0) {
            container.innerHTML = `<div class="no-results">No ${filter} answers found.</div>`;
        }
    }

    viewResults() {
        window.location.href = 'results.html';
    }

    resetToSettings() {
        this.hideAllSections();
        this.showSettings();
        this.updateUI();
    }

    showSettings() {
        document.getElementById('settings-panel').style.display = 'block';
        document.getElementById('loading').style.display = 'none';
    }

    updateUI() {
        // Update settings UI based on current settings
        document.getElementById('custom-question-count').value = this.quizSettings.questionCount;
        document.getElementById('timer-seconds').value = this.quizSettings.timerSeconds;
        document.getElementById('negative-marking').checked = this.quizSettings.negativeMarking;
        document.getElementById('shuffle-questions').checked = this.quizSettings.shuffleQuestions;
        document.getElementById('shuffle-options').checked = this.quizSettings.shuffleOptions;
        document.getElementById('instant-feedback').checked = this.quizSettings.instantFeedback;
        document.getElementById('category-filter').value = this.quizSettings.categoryFilter;
    }

    shuffleArray(array) {
        const shuffled = [...array];
        for (let i = shuffled.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        return shuffled;
    }

    hideAllSections() {
        const sections = [
            'settings-panel', 'quiz-interface', 'pause-screen', 
            'quiz-complete', 'review-mode', 'loading'
        ];
        
        sections.forEach(section => {
            const element = document.getElementById(section);
            if (element) {
                element.style.display = 'none';
            }
        });
    }
}

// Global Functions for UI
function setQuickQuestion(count) {
    document.getElementById('custom-question-count').value = count;
    if (window.quizApp) {
        window.quizApp.quizSettings.questionCount = count;
    }
}

function setQuickTimer(seconds) {
    document.getElementById('timer-seconds').value = seconds;
    if (window.quizApp) {
        window.quizApp.quizSettings.timerSeconds = seconds;
    }
}

function filterReview(filter) {
    // Update filter buttons
    document.querySelectorAll('.filter-btn').forEach(btn => btn.classList.remove('active'));
    event.target.classList.add('active');
    
    // Apply filter
    if (window.quizApp) {
        window.quizApp.displayReviewQuestions(filter);
    }
}

// Initialize the application
document.addEventListener('DOMContentLoaded', () => {
    if (window.location.pathname.includes('results.html')) {
        // Results page handler is in results.html
    } else {
        window.quizApp = new AdvancedQuizApp();
    }
});

// Handle page visibility changes (pause when tab is hidden)
document.addEventListener('visibilitychange', () => {
    if (window.quizApp && window.quizApp.isQuizActive && !window.quizApp.isPaused) {
        if (document.hidden) {
            // Optionally auto-pause when tab is hidden
            // window.quizApp.pauseQuiz();
        }
    }
});