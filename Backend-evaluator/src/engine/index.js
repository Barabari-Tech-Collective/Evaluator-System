import { setupSandboxEnv, teardownSandboxEnv } from '../sandbox/envBuilder.js';
import { evaluateResults } from '../scoring/evaluator.js';
import { injectEvaluatorTests } from './testInjector.js';
import { injectPythonTests } from './pythonTestInjector.js';
import { getAiFeedback } from '../utils/aiFeedback.js';
import { generateProjectFingerprint } from '../utils/plagiarism/jsFingerprinter.js';
import { storeFingerprint, checkPlagiarism } from '../utils/plagiarism/plagiarismStore.js';
import AdmZip from 'adm-zip';
import tmp from 'tmp';
import fs from 'fs-extra';
import path from 'path';

/**
 * Detects the project language based on files in the sandbox.
 */
async function detectLanguage(sandbox) {
    const checkPkg = await sandbox.commands.run('test -f /home/user/app/package.json && echo node || echo none');
    if (checkPkg.stdout.trim() === 'node') return 'node';

    const checkPy = await sandbox.commands.run('test -f /home/user/app/requirements.txt || test -f /home/user/app/main.py && echo python || echo none');
    if (checkPy.stdout.trim() === 'python') return 'python';

    return 'node'; // Default to node
}

/**
 * Runs the evaluation for a given job.
 */
export async function runEvaluation(jobData) {
    const { submission_zip_path, rubric_json, student_id, assignment_id } = jobData;
    let sandbox = null;

    try {
        console.log(`[runEvaluation] Starting for student ${student_id}`);
        sandbox = await setupSandboxEnv(submission_zip_path);
        
        const language = await detectLanguage(sandbox);
        console.log(`[runEvaluation] Detected language: ${language}`);

        let results;
        if (language === 'python') {
            results = await runPythonEvaluation(sandbox, jobData);
        } else {
            results = await runNodeEvaluation(sandbox, jobData);
        }

        // 3. Plagiarism Check (Logic-based fingerprinting)
        let plagiarism_info = { isPlagiarized: false };
        if (language === 'node') {
            try {
                console.log(`[runEvaluation] Running plagiarism check for ${student_id}...`);
                const tmpDir = tmp.dirSync({ unsafeCleanup: true });
                const zip = new AdmZip(submission_zip_path);
                zip.extractAllTo(tmpDir.name, true);
                
                const fingerprint = await generateProjectFingerprint(tmpDir.name);
                plagiarism_info = await checkPlagiarism(assignment_id, fingerprint, student_id);
                
                await storeFingerprint(assignment_id, student_id, fingerprint);
                tmpDir.removeCallback();

                if (plagiarism_info.isPlagiarized) {
                    console.warn(`[runEvaluation] PLAGIARISM DETECTED for ${student_id} (matched with ${plagiarism_info.matchedWith})`);
                    results.warnings.push(`PLAGIARISM WARNING: Logical structure matches another submission (Student ID: ${plagiarism_info.matchedWith}).`);
                }
            } catch (pErr) {
                console.error(`[runEvaluation] Plagiarism check failed:`, pErr.message);
            }
        }

        // Generate Smart AI Feedback using Groq/OpenAI (if enabled)
        let ai_feedback = null;
        if (process.env.GROQ_API_KEY || process.env.OPENAI_API_KEY) {
            console.log(`[runEvaluation] Fetching AI feedback...`);
            try {
                ai_feedback = await getAiFeedback(results.test_details, rubric_json);
            } catch (err) {
                console.error(`[runEvaluation] Failed to get AI feedback:`, err.message);
            }
        }

        return {
            student_id,
            assignment_id,
            status: 'evaluated',
            ...results,
            plagiarism: plagiarism_info,
            ai_feedback
        };

    } catch (err) {
        console.error(`Error during evaluation for ${student_id}:`, err);
        throw err;
    } finally {
        if (sandbox) await teardownSandboxEnv(sandbox);
    }
}

async function runNodeEvaluation(sandbox, jobData) {
    const { rubric_json } = jobData;
    
    // 1. Install Dependencies
    const pkgCmd = await sandbox.commands.run(`cat /home/user/app/package.json 2>/dev/null || echo '{}'`);
    let pkgJson = {};
    try { pkgJson = JSON.parse(pkgCmd.stdout); } catch (e) { }
    const allDeps = { ...pkgJson.dependencies, ...pkgJson.devDependencies };
    const hasJest = 'jest' in allDeps;
    const hasSupertest = 'supertest' in allDeps;
    const lockCheck = await sandbox.commands.run(`test -f /home/user/app/package-lock.json && echo yes || echo no`);
    const hasLockfile = lockCheck.stdout.trim() === 'yes';

    const baseInstall = hasLockfile ? 'npm ci --prefer-offline' : 'npm install --prefer-offline';
    const extraPkgs = [!hasJest && 'jest', !hasSupertest && 'supertest'].filter(Boolean).join(' ');
    const extraInstall = extraPkgs ? `&& npm install --save-dev ${extraPkgs} --prefer-offline` : '';

    await sandbox.commands.run(`cd /home/user/app && ${baseInstall} ${extraInstall} 2>&1`);

    // 2. Inject & Run Tests
    const jestOutputFile = '/home/user/jest-results.json';
    await injectEvaluatorTests(sandbox, rubric_json);
    
    const testCmd = await sandbox.commands.run(
        `cd /home/user/app && npx jest evaluator.test.js --json --outputFile=${jestOutputFile} --forceExit --testTimeout=20000 2>&1 || true`,
        { timeout: 90000 }
    );

    const catCmd = await sandbox.commands.run(`cat ${jestOutputFile} 2>/dev/null || echo '{}'`);
    
    // 3. Parse Results
    let passedCount = 0, failedCount = 0, totalTests = 0;
    const execution_logs = [], warnings = [], testDetails = [];
    let jestOutput = null;
    try { jestOutput = JSON.parse(catCmd.stdout); } catch (e) { }

    if (jestOutput?.testResults) {
        for (const suite of jestOutput.testResults) {
            const assertions = suite.assertionResults ?? suite.testResults;
            if (!Array.isArray(assertions)) continue;
            for (const t of assertions) {
                totalTests++;
                const passed = t.status === 'passed';
                const critMatch = t.fullName.match(/CRITERION:\[(.*?)\]/);
                const criterion = critMatch ? critMatch[1] : null;

                if (passed) {
                    passedCount++;
                    execution_logs.push(`✅ [PASS] ${t.fullName}`);
                } else {
                    failedCount++;
                    const errMsg = (t.failureMessages || []).join(' ').slice(0, 300);
                    warnings.push(`${t.fullName}: ${errMsg}`);
                    execution_logs.push(`❌ [FAIL] ${t.fullName}`);
                }
                testDetails.push({
                    name: t.fullName,
                    status: passed ? 'pass' : 'fail',
                    criterion,
                    duration: t.duration || 0,
                    error: passed ? undefined : (t.failureMessages || []).join(' ').slice(0, 300)
                });
            }
        }
    }

    return evaluateResults(rubric_json, { passedCount, totalTests, execution_logs: execution_logs.join('\n'), warnings, test_details: testDetails });
}

async function runPythonEvaluation(sandbox, jobData) {
    const { rubric_json } = jobData;

    // 1. Install Dependencies
    console.log(`[runPythonEvaluation] Installing python dependencies...`);
    await sandbox.commands.run(`pip install pytest pytest-json-report httpx 2>&1`);
    const reqCheck = await sandbox.commands.run(`test -f /home/user/app/requirements.txt && echo yes || echo no`);
    if (reqCheck.stdout.trim() === 'yes') {
        await sandbox.commands.run(`cd /home/user/app && pip install -r requirements.txt 2>&1`);
    }

    // 2. Inject & Run Tests
    const pytestOutputFile = '/home/user/pytest-results.json';
    await injectPythonTests(sandbox, rubric_json);

    await sandbox.commands.run(
        `cd /home/user/app && pytest test_evaluator.py --json-report --json-report-file=${pytestOutputFile} 2>&1 || true`,
        { timeout: 90000 }
    );

    const catCmd = await sandbox.commands.run(`cat ${pytestOutputFile} 2>/dev/null || echo '{}'`);
    
    // 3. Parse Results
    let passedCount = 0, failedCount = 0, totalTests = 0;
    const execution_logs = [], warnings = [], testDetails = [];
    let pyOutput = null;
    try { pyOutput = JSON.parse(catCmd.stdout); } catch (e) { }

    if (pyOutput?.tests) {
        for (const t of pyOutput.tests) {
            totalTests++;
            const passed = t.outcome === 'passed';
            
            // Extract criterion from naming convention if possible
            const critMatch = t.nodeid.match(/CRITERION:\[(.*?)\]/);
            const criterion = critMatch ? critMatch[1] : null;

            if (passed) {
                passedCount++;
                execution_logs.push(`✅ [PASS] ${t.nodeid}`);
            } else {
                failedCount++;
                const errMsg = (t.call?.longrepr || "Unknown error").slice(0, 300);
                warnings.push(`${t.nodeid}: ${errMsg}`);
                execution_logs.push(`❌ [FAIL] ${t.nodeid}`);
            }
            testDetails.push({
                name: t.nodeid,
                status: passed ? 'pass' : 'fail',
                criterion,
                duration: (t.duration || 0) * 1000, // convert to ms
                error: passed ? undefined : (t.call?.longrepr || "Unknown error").slice(0, 300)
            });
        }
    }

    return evaluateResults(rubric_json, { passedCount, totalTests, execution_logs: execution_logs.join('\n'), warnings, test_details: testDetails });
}



