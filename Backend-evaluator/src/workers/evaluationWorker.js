import 'dotenv/config';
import { Worker } from 'bullmq';
import { QUEUE_NAME, redisConnection } from '../queue/evaluationQueue.js';
import { runEvaluation } from '../engine/index.js';
import logger from '../utils/logger.js';
import fs from 'fs-extra';

// Helper to remove zip files for a job
const cleanupZip = async (jobData) => {
    if (!jobData?.submission_zip_path) return;
    const paths = Array.isArray(jobData.submission_zip_path)
        ? jobData.submission_zip_path
        : [jobData.submission_zip_path];
    for (const p of paths) {
        try { await fs.remove(p); } catch (e) {}
    }
};

// Processing logic for a singular student submission
const processJob = async (job) => {
    const log = logger.child(`job:${job.id}`);
    log.info(`Worker received job for assignment ${job.data.assignment_id}, student ${job.data.student_id}`);

    const result = await runEvaluation(job.data);
    log.info(`Evaluated successfully. Final score: ${result.score}`);
    return result;
};

const worker = new Worker(QUEUE_NAME, processJob, {
    connection: redisConnection,
    concurrency: 5
});

// Cleanup zip on success (job done, no more retries needed)
worker.on('completed', async (job) => {
    logger.info(`Job ${job.id} has completed!`);
    await cleanupZip(job.data);
});

// Cleanup zip only after ALL retries are exhausted
worker.on('failed', async (job, err) => {
    logger.error(`Job ${job.id} has failed: ${err.message}`);
    const maxAttempts = job.opts?.attempts ?? 1;
    if (job.attemptsMade >= maxAttempts) {
        logger.info(`Job ${job.id} exhausted all ${maxAttempts} attempts. Cleaning up zip.`);
        await cleanupZip(job.data);
    }
});

logger.info('Backend Evaluator Worker is listening for jobs...');

