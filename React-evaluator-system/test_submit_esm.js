import "dotenv/config";
import fs from "fs";
import FormData from "form-data";
import fetch from "node-fetch";

const BASE_URL = process.env.BASE_URL || "http://localhost:4000";

async function run() {
  const formData = new FormData();
  formData.append("submission_file", fs.createReadStream("mock-app-clean.zip"));
  formData.append("assignment_id", "assignment-123");
  formData.append("student_id", "student-456");
  formData.append("rubric_json", JSON.stringify({
    criteria: [
      { name: "Components", weight: 40 },
      { name: "State", weight: 60 }
    ]
  }));
  formData.append("evaluator_type", "playwright-ai");

  console.log("Submitting job to", `${BASE_URL}/evaluate`);
  try {
    const response = await fetch(`${BASE_URL}/evaluate`, {
      method: "POST",
      body: formData,
      headers: formData.getHeaders()
    });

    if (!response.ok) {
        const text = await response.text();
        console.error("Response not OK:", response.status, text);
        return;
    }

    const data = await response.json();
    console.log("Job submitted successfully:", data);

    if (data.jobId) {
      console.log(`Polling job ${data.jobId}...`);
      pollJob(data.jobId);
    }
  } catch (error) {
    console.error("Error submitting job:", error);
  }
}

async function pollJob(jobId) {
  const pollInterval = setInterval(async () => {
    try {
      const response = await fetch(`${BASE_URL}/evaluate/${jobId}`);
      const data = await response.json();
      console.log(`Job status: ${data.status}`);

      if (data.status === 'completed' || data.status === 'failed') {
        clearInterval(pollInterval);
        console.log("Job finished!");
        console.log(JSON.stringify(data.result || data.error, null, 2));
      }
    } catch (error) {
      console.error("Error polling job:", error);
      clearInterval(pollInterval);
    }
  }, 5000);
}

run();
