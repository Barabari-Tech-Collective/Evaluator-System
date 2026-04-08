import { Worker } from 'bullmq';
import { evaluate } from '../evaluator/index.js';
import { QUEUE_NAME, redisConnection } from '../queue/evaluationQueue.js';
import logger from '../utils/logger.js';
import fs from 'fs-extra';

/**
 * The processor function that handles individual jobs
 */
const jobProcessor = async (job) => {
    const { student_id, is_multipart, submission_zip_path } = job.data;
    logger.info(`[Worker] Started job ${job.id} for student ${student_id}`);
    
    try {
        const result = await evaluate(job.data);
        logger.info(`[Worker] Job ${job.id} completed. Final Score: ${result.score}`);
        return result;
    } catch (error) {
        logger.error(`[Worker] Job ${job.id} failed: ${error.message}`);
        throw error;
    } finally {
        // Cleanup temporary uploaded zip path if this was a multipart upload
        if (is_multipart && submission_zip_path) {
            try { await fs.remove(submission_zip_path); } catch (e) {}
        }
    }
};

// Initialize the Worker
export const evaluationWorker = new Worker(QUEUE_NAME, jobProcessor, {
    connection: redisConnection,
    concurrency: 10, // Adjust this based on resources and expected load
});

evaluationWorker.on('completed', (job, returnvalue) => {
    logger.info(`[Worker] Job ${job.id} finalized successfully`);
});

evaluationWorker.on('failed', (job, err) => {
    logger.error(`[Worker] Job ${job.id} finalized with error: ${err.message}`);
});

logger.info(`React Evaluation worker started on queue \`${QUEUE_NAME}\``);
