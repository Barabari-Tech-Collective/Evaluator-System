import fs from 'fs-extra';
import { Sandbox } from '@e2b/code-interpreter';
import path from 'path';
import logger from '../utils/logger.js';

/**
 * Initializes an E2B Sandbox and uploads the student zip to it.
 * @param {string} zipPath - The path to the uploaded ZIP file
 * @returns {Promise<Sandbox>} - The active E2B Sandbox
 */
export async function setupSandboxEnv(zipPath) {
    logger.info(`Setting up E2B Sandbox for file: ${zipPath}`);
    
    // 1. Create a new E2B sandbox
    const sandbox = await Sandbox.create();
    
    // 2. Read the zip file from local disk
    const zipData = await fs.readFile(zipPath);
    
    // 3. Write it into the E2B sandbox
    const remoteZipPath = '/home/user/submission.zip';
    await sandbox.files.write(remoteZipPath, zipData);
    
    // 4. Unzip the file in the sandbox
    const unzipCmd = await sandbox.commands.run(`unzip -qn ${remoteZipPath} -d /home/user/app`);
    
    if (unzipCmd.exitCode !== 0) {
        await sandbox.kill();
        throw new Error(`Failed to unzip submission inside sandbox: ${unzipCmd.stderr}`);
    }

    return sandbox;
}

/**
 * Cleans up the E2B CodeInterpreter sandbox.
 * @param {CodeInterpreter} sandbox - The active Sandbox
 */
export async function teardownSandboxEnv(sandbox) {
    if (sandbox) {
        logger.info('Tearing down E2B Sandbox...');
        await sandbox.kill();
    }
}
