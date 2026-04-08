import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SERVER_URL = 'http://localhost:3000/evaluate';
const ZIP_PATH = path.join(__dirname, 'test-projects/python-fastapi.zip');
const NUM_FILES = 30;

async function runLoadTest() {
    console.log(`Starting load test with ${NUM_FILES} files...`);
    const startTime = Date.now();

    const rubric = {
        criteria: [
            { name: "Code Quality", weight: 40 },
            { name: "Functionality", weight: 60 }
        ]
    };

    const jobIds = [];

    // 1. Submit requests
    // We'll use native fetch and FormData
    const submissions = Array.from({ length: NUM_FILES }).map(async (_, i) => {
        const formData = new FormData();
        const zipBuffer = fs.readFileSync(ZIP_PATH);
        const blob = new Blob([zipBuffer], { type: 'application/zip' });
        
        formData.append('submission_zip', blob, `submission_${i}.zip`);
        formData.append('assignment_id', 'load-test-1');
        formData.append('student_id', `student_${i}`);
        formData.append('rubric_json', JSON.stringify(rubric));

        try {
            const response = await fetch(SERVER_URL, {
                method: 'POST',
                body: formData
            });
            const data = await response.json();
            if (data.success) {
                jobIds.push(data.jobId);
                return data.jobId;
            } else {
                console.error(`Failed to submit job ${i}:`, data.error);
                return null;
            }
        } catch (error) {
            console.error(`Error submitting job ${i}:`, error.message);
            return null;
        }
    });

    await Promise.all(submissions);
    console.log(`Submitted ${jobIds.length}/${NUM_FILES} jobs.`);

    if (jobIds.length === 0) {
        console.error("No jobs were submitted successfully.");
        return;
    }

    // 2. Poll for Status
    let completedCount = 0;
    const totalJobs = jobIds.length;
    const POLL_INTERVAL = 5000; // 5 seconds

    while (completedCount < totalJobs) {
        try {
            const pollUrl = `${SERVER_URL}/${jobIds.join(',')}`;
            const response = await fetch(pollUrl);
            const data = await response.json();

            if (data.success) {
                const results = data.results;
                completedCount = results.filter(r => r.status === 'completed' || r.status === 'failed').length;
                const active = results.filter(r => r.status === 'active').length;
                const waiting = results.filter(r => r.status === 'waiting').length;

                console.log(`Progress: ${completedCount}/${totalJobs} done | ${active} active | ${waiting} waiting`);
            } else {
                console.error("Polling failed:", data.error);
            }
        } catch (error) {
            console.error("Error during polling:", error.message);
        }

        if (completedCount < totalJobs) {
            await new Promise(resolve => setTimeout(resolve, POLL_INTERVAL));
        }
    }

    const endTime = Date.now();
    const durationMs = endTime - startTime;
    const durationSec = (durationMs / 1000).toFixed(2);

    console.log("\nLoad Test Complete!");
    console.log(`Total Time: ${durationSec} seconds`);
    console.log(`Average Time per Job: ${(durationSec / totalJobs).toFixed(2)} seconds`);
}

runLoadTest();


