import { redisConnection } from '../../queue/evaluationQueue.js';

export async function storeFingerprint(assignmentId, studentId, fingerprint) {
    const key = `plagiarism:${assignmentId}:fingerprints`;
    const score = Date.now();
    await redisConnection.zadd(key, score, fingerprint);
    
    // Store the student-fingerprint mapping
    const mapKey = `plagiarism:${assignmentId}:mapping:${fingerprint}`;
    await redisConnection.set(mapKey, studentId);
}

export async function checkPlagiarism(assignmentId, fingerprint, excludeStudentId) {
    const mapKey = `plagiarism:${assignmentId}:mapping:${fingerprint}`;
    const matchedStudentId = await redisConnection.get(mapKey);
    
    if (matchedStudentId && matchedStudentId !== excludeStudentId) {
        return {
            isPlagiarized: true,
            matchedWith: matchedStudentId
        };
    }
    
    return { isPlagiarized: false };
}
