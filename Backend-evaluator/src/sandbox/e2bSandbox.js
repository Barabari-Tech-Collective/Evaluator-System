import { Sandbox } from '@e2b/code-interpreter';
import fs from 'fs';
import { runApiTests } from '../engine/testRunner.js';
import { evaluateResults } from '../scoring/evaluator.js';
import logger from '../utils/logger.js';

/**
 * Initializes the E2B sandbox for secure backend execution.
 * @param {Object} jobData The data containing zip path, rubric, student ID.
 * @returns {Promise<Object>} Execution result with score.
 */
export const executeSandboxEvaluation = async (jobData) => {
    const { assignment_id, submission_zip_path, rubric_json, api_tests } = jobData;
    let sandbox;

    try {
        logger.info(`Starting Sandbox Evaluation for: ${submission_zip_path}`);
        
        if (!process.env.E2B_API_KEY) {
            throw new Error('E2B_API_KEY is missing from environment variables');
        }

        // 1. Start sandbox
        sandbox = await Sandbox.create({ template: 'base' });
        logger.info(`Sandbox started: ${sandbox.sandboxId}`);

        // 2. Upload zip
        const zipFileBuffer = fs.readFileSync(submission_zip_path);
        await sandbox.files.write('/home/user/submission.zip', zipFileBuffer);

        // 3. Unzip
        const unzipProcess = await sandbox.commands.run(`unzip /home/user/submission.zip -d /home/user/project`);
        if (unzipProcess.exitCode !== 0) throw new Error(`Deploy Error: ${unzipProcess.stderr}`);

        // 4. Find root directory inside folder structure
        const findCmd = await sandbox.commands.run(`find /home/user/project -name "package.json"`);
        const packageJsonPath = findCmd.stdout.trim().split('\n')[0];
        if (!packageJsonPath) throw new Error('Missing package.json in zip context.');

        const projectDir = packageJsonPath.substring(0, packageJsonPath.lastIndexOf('/'));
        
        // 5. Install dependencies
        logger.info(`Running npm install in ${projectDir}...`);
        await sandbox.commands.run(`cd ${projectDir} && npm install`);

        // 6. Start server (Binding loopback to open port)
        await sandbox.commands.run(`cd ${projectDir} && PORT=8080 npm start`, { background: true });
        
        // Wait 3 seconds for server boot up
        await new Promise(resolve => setTimeout(resolve, 3000));
        
        const serverHostname = sandbox.getHostname(8080);
        logger.info(`Starting Test Suite against http://${serverHostname}`);

        // ===== 7. API TESTING =====
        // Runs predefined/passed api tests against the sandbox external URL
        const testResults = await runApiTests(`http://${serverHostname}`, api_tests);

        // ===== 8. SCORING =====
        // Compares test success percentage against the rubric weights to output Structured JSON
        const finalResult = evaluateResults(rubric_json, testResults);
        
        return finalResult;

    } catch (error) {
        logger.error('Error during execution:', error);
        return {
            score: 0,
            feedback: "Evaluation crashed during execution.",
            rubric_breakdown: [],
            warnings: [error.message],
            execution_logs: error.stack,
            pass: false
        };
    } finally {
        if (sandbox) {
            logger.info(`Destroying Sandbox: ${sandbox.sandboxId}`);
            await sandbox.kill();
        }
    }
};
