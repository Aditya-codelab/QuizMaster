const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const path = require('path');
const db = require('./config/db');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(bodyParser.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// Helper to generate a random 6-character code
function generateCode() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

// Helper to parse JSON from DB safely
function safeParse(val) {
  if (typeof val === 'string') {
    try { return JSON.parse(val); } catch (e) { return val; }
  }
  return val;
}

// ----- AUTHENTICATION ROUTES -----

app.post('/api/register', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password || password.length < 6) {
    return res.status(400).json({ error: 'Username required and password must be at least 6 characters.' });
  }

  db.query('SELECT id FROM users WHERE username = ?', [username], (err, results) => {
    if (err) return res.status(500).json({ error: 'Database check error', details: err });
    if (results.length > 0) return res.status(400).json({ error: 'Username already taken.' });

    db.query('INSERT INTO users (username, password) VALUES (?, ?)', [username, password], (err, insertResult) => {
      if (err) return res.status(500).json({ error: 'Database insert error', details: err });
      res.status(201).json({ message: 'Registration successful!', id: insertResult.insertId, username });
    });
  });
});

app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ error: 'Username and password required.' });

  db.query('SELECT id, username, password FROM users WHERE username = ?', [username], (err, results) => {
    if (err) return res.status(500).json({ error: 'Database query error', details: err });
    if (results.length === 0 || results[0].password !== password) {
      return res.status(401).json({ error: 'Invalid username or password.' });
    }
    res.status(200).json({ message: 'Login successful', user: { id: results[0].id, username: results[0].username } });
  });
});

// ----- DASHBOARD & QUIZ MANAGEMENT -----

app.get('/api/dashboard/:conductorId', (req, res) => {
  const { conductorId } = req.params;
  const query = `
    SELECT q.id, q.title, q.subject, q.code, q.status, q.created_at, COUNT(a.id) as attemptsCount
    FROM quizzes q
    LEFT JOIN attempts a ON q.id = a.quiz_id
    WHERE q.conductor_id = ?
    GROUP BY q.id
    ORDER BY q.created_at DESC
  `;
  db.query(query, [conductorId], (err, results) => {
    if (err) return res.status(500).json({ error: 'Database error fetching dashboard', details: err });
    res.status(200).json(results);
  });
});

app.patch('/api/quizzes/:id/status', (req, res) => {
  const { status } = req.body;
  db.query('UPDATE quizzes SET status = ? WHERE id = ?', [status, req.params.id], (err) => {
    if (err) return res.status(500).json({ error: 'Failed to update status' });
    res.status(200).json({ message: 'Status updated' });
  });
});

app.delete('/api/quizzes/:id', (req, res) => {
  db.query('DELETE FROM quizzes WHERE id = ?', [req.params.id], (err) => {
    if (err) return res.status(500).json({ error: 'Failed to delete quiz' });
    res.status(200).json({ message: 'Quiz deleted' });
  });
});

// GET /api/quizzes/:id/analytics -> Fetch detailed stats
app.get('/api/quizzes/:id/analytics', (req, res) => {
  const quizId = req.params.id;
  
  // 1. Fetch Leaderboard
  db.query('SELECT * FROM attempts WHERE quiz_id = ? ORDER BY score DESC, attempted_at ASC', [quizId], (err, attempts) => {
    if (err) return res.status(500).json({ error: 'Error fetching attempts' });
    
    // 2. Fetch Question Analysis
    const qaQuery = `
      SELECT q.id, q.question_text, COUNT(aa.id) as total_answers, SUM(CASE WHEN aa.is_correct = 1 THEN 1 ELSE 0 END) as correct_answers
      FROM questions q
      LEFT JOIN attempt_answers aa ON q.id = aa.question_id
      WHERE q.quiz_id = ?
      GROUP BY q.id
    `;
    db.query(qaQuery, [quizId], (err, qStats) => {
      if (err) return res.status(500).json({ error: 'Error fetching question stats' });
      res.status(200).json({ leaderboard: attempts, questionStats: qStats });
    });
  });
});

// ----- CREATING & FETCHING QUIZ -----

app.post('/api/quizzes', (req, res) => {
  const { conductorId, title, subject, timeLimit, randomizeQuestions, showResults, questions } = req.body;
  
  if (!conductorId || !title || !subject || !questions || questions.length === 0) {
    return res.status(400).json({ error: 'Missing required quiz details.' });
  }

  const code = generateCode();
  const insertQuizQuery = 'INSERT INTO quizzes (conductor_id, title, subject, code, time_limit, randomize_questions, show_results) VALUES (?, ?, ?, ?, ?, ?, ?)';
  
  db.query(insertQuizQuery, [conductorId, title, subject, code, timeLimit || 0, randomizeQuestions ? 1 : 0, showResults ? 1 : 0], (err, quizResult) => {
    if (err) return res.status(500).json({ error: 'Database error creating quiz', details: err });
    
    const quizId = quizResult.insertId;
    const insertQuestionQuery = 'INSERT INTO questions (quiz_id, question_type, question_text, options, correct_answer) VALUES ?';
    
    const values = questions.map(q => [
      quizId, 
      q.questionType, 
      q.questionText, 
      q.questionType === 'SHORT_ANSWER' ? null : JSON.stringify(q.options), 
      q.correctAnswer
    ]);
    
    db.query(insertQuestionQuery, [values], (err) => {
      if (err) return res.status(500).json({ error: 'Database error saving questions', details: err });
      res.status(201).json({ message: 'Quiz created successfully', code: code, link: `http://localhost:${PORT}/#!/join/${code}` });
    });
  });
});

app.get('/api/quizzes/:code', (req, res) => {
  const { code } = req.params;
  db.query('SELECT * FROM quizzes WHERE code = ?', [code], (err, quizResult) => {
    if (err) return res.status(500).json({ error: 'Database error finding quiz' });
    if (quizResult.length === 0) return res.status(404).json({ error: 'Quiz not found' });
    
    const quiz = quizResult[0];
    if (quiz.status === 'CLOSED') return res.status(403).json({ error: 'This quiz is no longer accepting responses.' });

    db.query('SELECT id, question_type as questionType, question_text as questionText, options, correct_answer as correctAnswer FROM questions WHERE quiz_id = ?', [quiz.id], (err, qResult) => {
      if (err) return res.status(500).json({ error: 'Database error finding questions' });
      
      quiz.questions = qResult.map(q => ({
        id: q.id,
        questionType: q.questionType,
        questionText: q.questionText,
        options: safeParse(q.options),
        // Don't send correct answers to the client completely for high security, but for our simple implementation we send it so the frontend can show it if show_results is true.
        correctAnswer: q.correctAnswer
      }));
      res.status(200).json(quiz);
    });
  });
});

// ----- TAKING QUIZ & ATTEMPTS -----

app.post('/api/attempts', (req, res) => {
  const { quizId, studentName, studentEmail, answers } = req.body;
  // answers is an array: { questionId: ID, answer: string/array }
  
  // First, get the correct answers to evaluate on the server instead of trusting client
  db.query('SELECT id, question_type as questionType, correct_answer as correctAnswer FROM questions WHERE quiz_id = ?', [quizId], (err, questions) => {
    if (err) return res.status(500).json({ error: 'Error validating answers' });
    
    let score = 0;
    const evaluatedAnswers = answers.map(clientAns => {
      const q = questions.find(qu => qu.id === clientAns.questionId);
      if (!q) return null;
      
      let isCorrect = false;
      const clientProvided = Array.isArray(clientAns.answer) ? clientAns.answer.sort().join(',') : String(clientAns.answer || '').trim();
      const actualCorrect = String(q.correctAnswer).trim();
      
      if (q.questionType === 'SHORT_ANSWER') {
        isCorrect = clientProvided.toLowerCase() === actualCorrect.toLowerCase();
      } else {
        isCorrect = clientProvided === actualCorrect;
      }
      
      if (isCorrect) score++;
      return { question_id: q.id, student_answer: clientProvided, is_correct: isCorrect };
    }).filter(x => x !== null);

    // Save attempt
    db.query('INSERT INTO attempts (quiz_id, student_name, student_email, score, total_questions) VALUES (?, ?, ?, ?, ?)', [quizId, studentName, studentEmail || null, score, questions.length], (err, attemptResult) => {
      if (err) return res.status(500).json({ error: 'Database error saving attempt' });
      
      const attemptId = attemptResult.insertId;
      if (evaluatedAnswers.length > 0) {
        const insertAnsQuery = 'INSERT INTO attempt_answers (attempt_id, question_id, student_answer, is_correct) VALUES ?';
        const values = evaluatedAnswers.map(ans => [attemptId, ans.question_id, ans.student_answer, ans.is_correct ? 1 : 0]);
        
        db.query(insertAnsQuery, [values], (err) => {
          if (err) console.error('Error saving attempt answers:', err);
        });
      }
      res.status(201).json({ message: 'Attempt saved successfully', score, total: questions.length });
    });
  });
});

// ----- QUESTION BANK -----

app.get('/api/question-bank/:conductorId', (req, res) => {
  db.query('SELECT * FROM question_bank WHERE conductor_id = ?', [req.params.conductorId], (err, results) => {
    if (err) return res.status(500).json({ error: 'DB error' });
    const parsed = results.map(q => ({ ...q, options: safeParse(q.options) }));
    res.status(200).json(parsed);
  });
});

app.post('/api/question-bank', (req, res) => {
  const { conductorId, questionType, questionText, options, correctAnswer } = req.body;
  const insertQuery = 'INSERT INTO question_bank (conductor_id, question_type, question_text, options, correct_answer) VALUES (?, ?, ?, ?, ?)';
  db.query(insertQuery, [conductorId, questionType, questionText, questionType==='SHORT_ANSWER'?null:JSON.stringify(options), correctAnswer], (err, result) => {
    if (err) return res.status(500).json({ error: 'Error adding to bank', details: err });
    res.status(201).json({ message: 'Added to bank', id: result.insertId });
  });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
