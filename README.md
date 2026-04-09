# 🚀 Edtech Evaluator System (Unified Architecture)

This repository contains the complete execution environment for automated, AI-powered evaluation of both backend and frontend student code submissions. The system securely assesses applications using dynamic cloud sandboxes (E2B) and provides rich rubric-based feedback.

## 📁 System Architecture

The architecture has been recently refactored to extract shared logic, reducing redundancy and making scaling easier:

- **`eval-core`**: A shared internal Node.js package containing common schemas (Zod), Redis configurations, logging, and E2B sandbox helper utilities.
- **`Backend-evaluator`**: Evaluates Express.js and FastAPI backends (Runs on `PORT 3000`). Handles execution of automated test suites (Jest/Pytest) and AST plagiarism detection.
- **`React-evaluator-system`**: Evaluates React frontend applications (Runs on `PORT 4000`). Automatically builds React apps and uses Playwright for comprehensive UI testing and DOM metrics extraction.

---

## ⚙️ Initial Setup & Installation

### 1. Prerequisites
- **Node.js**: v18 or later
- **Redis**: Running locally (or via Docker) on `localhost:6379`
- **E2B API Key**: For code interpretation sandboxes
- **AI API Key**: Groq or OpenAI API key for AI feedback generation

### 2. Install & Link Dependencies
Because the backend and react evaluators depend on `eval-core`, you must install and link `eval-core` first to ensure the common shared dependencies resolve correctly.

Open your terminal in this root folder and run:

**Step A: Setup Shared Core**
```bash
cd eval-core
npm install
npm link
cd ..
```

**Step B: Setup Backend Evaluator**
```bash
cd Backend-evaluator
npm install
npm link @edtech/eval-core
cd ..
```

**Step C: Setup React Evaluator**
```bash
cd React-evaluator-system
npm install
npm link @edtech/eval-core
cd ..
```

### 3. Environment Variables
You need to provide API keys and ports for both services.

**In `Backend-evaluator/.env`**:
```ini
PORT=3000
REDIS_HOST=localhost
REDIS_PORT=6379
E2B_API_KEY=your_e2b_key_here
GROQ_API_KEY=your_groq_or_openai_key_here
```

**In `React-evaluator-system/.env`**:
```ini
PORT=4000
REDIS_HOST=localhost
REDIS_PORT=6379
E2B_API_KEY=your_e2b_key_here
GROQ_API_KEY=your_groq_or_openai_key_here
```

---

## 🚀 Running the Evaluators

The system enforces independent execution isolation with distinct process and queue handlers. You will need separate terminals to run all pieces.

### 1. Ensure Redis is Running
Before starting the evaluators, your Redis server must be running!
```bash
redis-server
```

### 2. Start the Backend Evaluator (Requires Server + Worker)
The backend evaluator uses a BullMQ Background Worker model for heavy execution.

```bash
# Terminal 1 - Start the API Server
cd Backend-evaluator
npm run start:server

# Terminal 2 - Start the Job Worker
cd Backend-evaluator
npm run start:worker
```
*(The backend API is now listening on **http://localhost:3000**)*

### 3. Start the React Evaluator
The React Evaluator currently handles queueing and execution within the main service run.

```bash
# Terminal 3 - Start React Server
cd React-evaluator-system
npm start
```
*(The React API is now listening on **http://localhost:4000**)*

---

## 🧪 Testing the Evaluators via Postman

Both systems rely on async execution due to the container building/testing times (10s to 120s+). The initial submission request queues the job and returns a `jobId`, which you must then poll to retrieve final results.

### 📝 Zipping Rules Before Testing
- Ensure the main files (`package.json`, `src/`, `main.py`) sit directly at the root of the `.zip`.
- **CRITICAL**: Exclude `node_modules/`, `__pycache__/`, and `.git/`. If included, it significantly degrades container startup times.
- Terminal ZIP Command: `zip -r submission.zip . -x "node_modules/*" ".git/*"`

---

### Method A: Testing the Backend Evaluator
1. Open **Postman**.
2. Make a **POST** request to `http://localhost:3000/evaluate`.
3. Select the **Body** tab and choose **form-data**.
4. Add these entries:
   - `submission_zip` (Set Type to **File**): Browse and upload your zipped Node or Python project.
   - `assignment_id` (Text): `assignment-backend-1`
   - `student_id` (Text): `student-1`
   - `evaluator_type` (Text): `node-jest` or `python-pytest`
   - `rubric_json` (Text): `{"criteria": [{"name": "Validation", "weight": 50}, {"name": "Security", "weight": 50}]}`
5. Click **Send**.
6. Copy the returned `jobId` and **GET** `http://localhost:3000/evaluate/:jobId`. Status will be `pending` until it eventually hits `completed` and shows your score and generated AI feedback.

### Method B: Testing the React Evaluator
1. Open **Postman**.
2. Make a **POST** request to `http://localhost:4000/evaluate`.
3. Select the **Body** tab and choose **form-data**.
4. Add these entries:
   - `submission_file` (Set Type to **File**): Browse and upload your zipped React project.
   - `assignment_id` (Text): `assignment-react-1`
   - `student_id` (Text): `student-2`
   - `evaluator_type` (Text): `playwright-ai`
   - `rubric_json` (Text): `{"criteria": [{"name": "Component State", "weight": 40}, {"name": "UI/UX", "weight": 60}]}`
5. Click **Send**.
6. Copy the returned `jobId` from the JSON response.
7. **GET** `http://localhost:4000/evaluate/:jobId` repeatedly to poll the status until the assessment engine gives your final result.
