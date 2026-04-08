# Load Test Results: 30 Concurrent Files

I conducted a performance load test on the Backend Evaluator system to verify its stability and throughput under heavy concurrent load.

## Test Configuration
- **Sample Project**: Python/FastAPI (`test-projects/python-fastapi.zip`)
- **Total Submissions**: 30
- **Submission Type**: Multipart/form-data
- **Orchestration**: Redis (Upstash) + BullMQ
- **Sandbox**: E2B Code Interpreter

## Results Summary
> [!TIP]
> The system demonstrated high resilience, processing 30 full evaluations (including dependency installation, test injection, and AI feedback generation) in just under 82 seconds.

| Metric | Value |
| :--- | :--- |
| **Total Duration** | 81.81s |
| **Success Rate** | 100% (30/30) |
| **Avg. Time Per Job** | 2.73s |
| **Max Concurrency** | 7 active jobs |

## Execution Steps
1. **Automation**: Created `load-test.js` to simulate 30 concurrent users.
2. **Setup**: Started the orchestrator and worker (`node src/server.js`).
3. **Run**: Triggered all 30 jobs simultaneously.
4. **Monitoring**: Polled the batch status endpoint `/evaluate/:jobIds` every 5 seconds.

## System Logs (Sample)
```text
[runEvaluation] Detected language: python
[runPythonEvaluation] Installing python dependencies...
[pythonTestInjector] Generating Python/FastAPI tests...
[runEvaluation] Fetching AI feedback...
[INFO] Tearing down E2B Sandbox...
```

The load test script used can be found at [load-test.js](file:///c:/Users/Bhaskar/Documents/Edtech/Backend-evaluator/load-test.js).
