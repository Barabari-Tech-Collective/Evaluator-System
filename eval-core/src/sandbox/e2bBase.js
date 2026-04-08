import { Sandbox } from '@e2b/code-interpreter';
import fs from 'fs';
import logger from '../utils/logger.js';

export const initSandbox = async (submissionZipPath) => {
  if (!process.env.E2B_API_KEY) {
    throw new Error('E2B_API_KEY is missing from environment variables');
  }

  logger.info(`Starting Sandbox for: ${submissionZipPath}`);
  const sandbox = await Sandbox.create({ template: 'base' });
  logger.info(`Sandbox started: ${sandbox.sandboxId}`);

  try {
    const zipFileBuffer = fs.readFileSync(submissionZipPath);
    await sandbox.files.write('/home/user/submission.zip', zipFileBuffer);

    const unzipProcess = await sandbox.commands.run(`unzip /home/user/submission.zip -d /home/user/project`);
    if (unzipProcess.exitCode !== 0) {
      throw new Error(`Unzip Error: ${unzipProcess.stderr}`);
    }

    return sandbox;
  } catch (error) {
    if (sandbox) await sandbox.kill();
    throw error;
  }
};

export const findProjectRoot = async (sandbox, markerFile = 'package.json') => {
  const findCmd = await sandbox.commands.run(`find /home/user/project -name "${markerFile}"`);
  const filePath = findCmd.stdout.trim().split('\n')[0];
  if (!filePath) return null;

  return filePath.substring(0, filePath.lastIndexOf('/'));
};
