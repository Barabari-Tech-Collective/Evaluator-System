import { Queue } from 'bullmq';
import Redis from 'ioredis';

// Construct the Redis connection from the global URL or fallback local
export const redisConnection = process.env.REDIS_URL 
    ? new Redis(process.env.REDIS_URL, { maxRetriesPerRequest: null })
    : {
        host: process.env.REDIS_HOST || '127.0.0.1',
        port: parseInt(process.env.REDIS_PORT || '6379'),
        maxRetriesPerRequest: null,
      };

export const QUEUE_NAME = process.env.QUEUE_NAME || 'react-evaluation';

// The Queue instance where jobs are added
export const evaluationQueue = new Queue(QUEUE_NAME, {
    connection: redisConnection,
    defaultJobOptions: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 2000 },
        removeOnComplete: { count: 100, age: 3600 }, 
        removeOnFail: { count: 200, age: 86400 }     
    }
});

// Helper to gracefully shutdown
export const closeQueue = async () => {
    await evaluationQueue.close();
};

export async function addEvaluationJob(params) {
  return await evaluationQueue.add('evaluate-react', params);
}
