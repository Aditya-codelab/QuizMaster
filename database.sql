CREATE DATABASE IF NOT EXISTS quizmaster_db;
USE quizmaster_db;

-- Drop dependent tables first
DROP TABLE IF EXISTS attempt_answers;
DROP TABLE IF EXISTS attempts;
DROP TABLE IF EXISTS questions;
DROP TABLE IF EXISTS quizzes;
DROP TABLE IF EXISTS question_bank;
DROP TABLE IF EXISTS users;

-- 1. Create the Users table for Conductors
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(255) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Quizzes table now belongs to a conductor
CREATE TABLE IF NOT EXISTS quizzes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    conductor_id INT NOT NULL,
    title VARCHAR(255) NOT NULL,
    subject VARCHAR(255) NOT NULL,
    code VARCHAR(6) UNIQUE NOT NULL,
    status ENUM('OPEN', 'CLOSED') DEFAULT 'OPEN',
    time_limit INT DEFAULT 30, -- In seconds, 0 means no limit
    randomize_questions BOOLEAN DEFAULT FALSE,
    show_results BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (conductor_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 3. Questions table supporting multiple types
CREATE TABLE IF NOT EXISTS questions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    quiz_id INT,
    question_type ENUM('MULTIPLE_CHOICE', 'TRUE_FALSE', 'MULTIPLE_SELECT', 'SHORT_ANSWER') DEFAULT 'MULTIPLE_CHOICE',
    question_text TEXT NOT NULL,
    options JSON NULL, -- Will store ['Option A', 'Option B'] etc or NULL for Short Answer
    correct_answer VARCHAR(255) NOT NULL, -- e.g. "0" (index), "0,2" (indexes), or "Exact Word"
    FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE CASCADE
);

-- 4. attempts table (summary)
CREATE TABLE IF NOT EXISTS attempts (
    id INT AUTO_INCREMENT PRIMARY KEY,
    quiz_id INT,
    student_name VARCHAR(255) NOT NULL,
    student_email VARCHAR(255),
    score INT NOT NULL,
    total_questions INT NOT NULL,
    attempted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE CASCADE
);

-- 5. attempt_answers table for per-question analysis
CREATE TABLE IF NOT EXISTS attempt_answers (
    id INT AUTO_INCREMENT PRIMARY KEY,
    attempt_id INT,
    question_id INT,
    student_answer TEXT,
    is_correct BOOLEAN,
    FOREIGN KEY (attempt_id) REFERENCES attempts(id) ON DELETE CASCADE,
    FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
);

-- 6. question_bank table
CREATE TABLE IF NOT EXISTS question_bank (
    id INT AUTO_INCREMENT PRIMARY KEY,
    conductor_id INT NOT NULL,
    question_type ENUM('MULTIPLE_CHOICE', 'TRUE_FALSE', 'MULTIPLE_SELECT', 'SHORT_ANSWER') DEFAULT 'MULTIPLE_CHOICE',
    question_text TEXT NOT NULL,
    options JSON NULL,
    correct_answer VARCHAR(255) NOT NULL,
    FOREIGN KEY (conductor_id) REFERENCES users(id) ON DELETE CASCADE
);
