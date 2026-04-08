# 🚀 Backend Evaluator (AI-Powered API Assessment Engine)

A **production-ready backend evaluator** that securely assesses student backend applications (Node.js/Express, Python/FastAPI) by spinning up dynamic cloud sandboxes, executing automated tests, and providing comprehensive AI feedback.

Built for:
- Education platforms
- Automated backend assessments
- Batch evaluation (multiple students at once)
- Secure, isolated execution of untrusted code
- Plagiarism detection and code analysis

---

## What this Evaluator Does

- Accepts **single or batch ZIP file uploads** containing student backend projects.
- Spins up a **secure E2B Cloud Sandbox**.
- Automatically detects the project type (Node.js or Python).
- Safely runs `npm install` or `pip install` isolated from your host.
- Generates and executes **automated test suites** (Jest for Node, Pytest for Python) against the submission.
- Performs **AST-based plagiarism detection** using logical fingerprinting to ensure academic integrity.
- Consults an LLM (e.g., Groq/OpenAI) for **rubric-based technical feedback** and scoring.
- Returns a structured **JSON response** with scores, rubric breakdowns, and logs.

---

## 📁 Project Structure

```text
backend-evaluator/
├── src/
│   ├── engine/       # Evaluation logic (running tests, generating reports)
│   ├── queue/        # Redis-backed BullMQ system (async job handling)
│   ├── routes/       # Fastify API routes (e.g., /evaluate)
│   ├── sandbox/      # E2B Sandbox config for secure isolation
│   ├── scoring/      # AI scoring rubrics and feedback generation
│   ├── utils/        # Plagiarism detection (AST fingerprinting) and logger
│   ├── workers/      # Background workers for processing evaluation jobs
│   └── server.js     # Main Fastify server entry point
├── uploads/          # Local storage for temporary submission zips
├── package.json      # App dependencies and scripts
└── README.md         # Project documentation
```

---

## 🔗 API Endpoints

### 1. `POST /evaluate`
Queues one or multiple student zipped repositories for evaluation.

### 2. `GET /evaluate/:jobId`
Used to poll the status of an ongoing evaluation. Supports comma-separated IDs for batch polling.

---

## Request Payload (Postman Ready)

### Headers
*No manual headers needed if submitting `form-data`.*

### Body (form-data)

| Key | Type | Value |
| :--- | :--- | :--- |
| `submission_zip` | **File** | Select the `.zip` file(s) from your computer. |
| `assignment_id` | Text | `assignment-123` |
| `student_id` | Text | `student-456` |
| `rubric_json` | Text | `{"criteria": [{"name": "Validation", "weight": 40}, {"name": "Security", "weight": 60}]}` |
| `evaluator_type` | Text | `node-jest` or `python-pytest` (optional) |

> **Pro-Tip**: You can attach multiple zip files to `submission_zip` in one request to queue a batch!

---

## Response Structure

### 1. Initial Queue Response (JSON)
The API immediately returns job IDs for the background queue:
```json
{
  "success": true,
  "message": "Evaluation queued. Poll /evaluate/:jobId to check status.",
  "jobId": "877c150c-908d-430a-...",
  "jobIds": [
      "877c150c-908d-430a-...",
      "095b850c-1234-430a-..."
  ],
  "status": "pending"
}
```

### 2. Polling Success Response (JSON)
When making a GET request to `/evaluate/:jobId`:
```json
{
  "success": true,
  "jobId": "877c150c-...",
  "status": "completed",
  "result": {
    "score": 85,
    "rubric_breakdown": {
      "Validation": 40,
      "Security": 45
    },
    "feedback": "Excellent security implementation. However, input validation could be more robust.",
    "plagiarism_score": 0.05,
    "execution_logs": "=== npm install ===\n...",
    "status": "pass"
  },
  "error": null
}
```

---

## Security & Safety

- **Full Isolation**: All student code is executed inside **E2B Sandboxes**, ensuring no code runs on the host machine.
- **Resource Constraints**: Pre-configured execution timeouts and memory limits prevent resource exhaustion.
- **Dependency Safety**: `node_modules` and `venv` are created freshly inside the sandbox.

---

## How to Clone & Run Locally

### 1. Clone the Repository

```bash
git clone https://github.com/<your-username>/backend-evaluator.git
cd backend-evaluator
```

### 2. Install Dependencies
Ensure you have **Node.js (v18+)** and **Redis** installed.

```bash
npm install
```

### 3. Setup Environment Variables
Create a `.env` file in the root directory:
```ini
# E2B Configuration
E2B_API_KEY=your_e2b_key_here

# AI Configuration
OPENAI_API_KEY=your_openai_key_here
# or GROQ_API_KEY if using Groq

# Redis Configuration (for BullMQ)
REDIS_HOST=localhost
REDIS_PORT=6379

# Server Configuration
PORT=4000
```

### 4. Start the Application

You need to run both the API server and the background worker:

**Start the Server:**
```bash
npm run start:server
```

**Start the Worker:**
```bash
npm run start:worker
```

*For development with auto-reload:*
```bash
npm run dev
```

---

## How to Zip Projects for Submission

**Requirements:**
- The `.zip` should contain `package.json` (for Node) or `requirements.txt`/`main.py` (for Python) at the root.
- **Do not** include `node_modules/` or `__pycache__/`.

### Using Command Line
```bash
zip -r submission.zip . -x "node_modules/*" ".git/*"
```

---

## testing the Application

1. Open **Postman**.
2. Make a **POST** request to `http://localhost:4000/evaluate`.
3. In the **Body** tab, choose **form-data**.
4. Add the parameters (see *Request Payload* section above).
5. For `submission_zip`, change the type to **File** and upload your project zip.
6. Click **Send**!
7. Poll `GET http://localhost:4000/evaluate/:jobId` to see the results.
