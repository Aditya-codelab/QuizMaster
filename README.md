# QuizMaster - Full-Stack Web Platform

A robust, web-based quiz conducting platform designed as a college project submission.

## NMIMS Web Programming Syllabus Mapping

This project explicitly demonstrates topics 1-6 from the SVKM NMIMS Web Programming syllabus:

1. **HTML & CSS**: The application `public/index.html` uses semantic HTML5 and `public/css/style.css` provides responsive, modern design using Flexbox, CSS Grid, and custom variables.
2. **JavaScript & AngularJS 1.8**: Implemented in `public/js/app.js`. Demonstrates Single Page Application architecture, Modules, Controllers (`MainController`), Two-Way Data Binding (`ng-model`), iteration (`ng-repeat`), event handling (`ng-click`, `ng-submit`), and built-in services (`$http`, `$interval`, `$location`).
3. **Forms & Validations**: The Create Quiz and Join Quiz forms use AngularJS form validation (`novalidate`, `required`, `$valid`, `$invalid`, `ng-disabled`) preventing submission of incomplete or incorrect data.
4. **Backend with Node.js & Express.js**: `server.js` manages REST APIs for saving quizzes, fetching questions, and processing attempts. Uses modules (`express`, `body-parser`, `cors`).
5. **Database (MySQL)**: Connects via `config/db.js`. Performs complete structured queries via `mysql2` driver. Implements normalized tables (`quizzes`, `questions`, `attempts`) linked via **Foreign Keys** with `ON DELETE CASCADE`.
6. **Architecture**: Clean MVC (Model-View-Controller) separation via AngularJS front-end communicating via asynchronous `$http` REST API calls to a Node.js backend resting over a MySQL database.

## System Workflow & Advanced Features
- **Conductor Authentication**: Teachers/Conductors must register and log in to a secure profile before they can manage or create quizzes. Includes client-side minimum length validations and distinct REST API checks.
- **Conductor Dashboard**: Once logged in, the system retrieves a comprehensive log displaying every quiz they have authored along with the real-time exact count of total student attempts via a `LEFT JOIN` SQL execution.
- **Conductor Role (Quiz Customization)**: Can generate dynamic quizzes with N questions, 4 options, and correct answers. Yields a unique 6-character code upon generation.
- **Student Role**: Enters 6-character code, provides Name & Email, executes a timed quiz (30-seconds per question using `$interval`).
- **Student Dashboard**: Live Progress Bar and fully calculated results table at the end highlighting correct vs incorrect choices dynamically via `ng-class`.

---

## Setup Instructions

### 1. Database Setup
1. Ensure your local MySQL server (XAMPP, WAMP, or MySQL Workbench) is running.
2. Open your MySQL client and run the script inside `database.sql` to generate the `quizmaster_db`, tables, and foreign keys.

### 2. Backend Initialization
1. Open a terminal inside the `QuizMaster-Platform` repository surface.
2. Run `npm install` to download node modules (`express`, `cors`, `mysql2`, `body-parser`).
3. Check `config/db.js` and verify the MySQL `user` and `password` matches your local server credentials (by default it uses `root` and no password for XAMPP).

### 3. Start Server
1. Inside the terminal, run `npm start` or `node server.js`.
2. The Node application should prompt: `Server running on http://localhost:3000`
3. Open your web browser and navigate directly to `http://localhost:3000`.
