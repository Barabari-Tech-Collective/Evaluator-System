import axios from 'axios';

/**
 * Executes a suite of API tests against the sandbox environment.
 * @param {string} baseUrl The base URL of the sandbox server.
 * @param {Array} apiTests An array of test objects to validate the server behavior.
 * @returns {Promise<Object>} Object containing test success counts, total, logs, warnings.
 */
export const runApiTests = async (baseUrl, apiTests) => {
    let passedCount = 0;
    let failedCount = 0;
    const execution_logs = [];
    const warnings = [];

    // Fallback simple payload test if none provided for MVP testing
    const tests = apiTests && apiTests.length > 0 ? apiTests : [
        {
            name: "Health Check Endpoints (200 OK)",
            method: "GET",
            endpoint: "/health",
            expectedStatus: 200
        },
        {
            name: "Handles Invalid Route (404 Not Found)",
            method: "GET",
            endpoint: "/this-route-does-not-exist-at-all",
            expectedStatus: 404
        }
    ];

    console.log(`Executing ${tests.length} tests against ${baseUrl}`);

    for (const test of tests) {
        const url = `${baseUrl}${test.endpoint}`;
        execution_logs.push(`[TEST STARTED] ${test.name}: ${test.method} ${test.endpoint}`);

        try {
            const response = await axios({
                method: test.method,
                url: url,
                data: test.payload || undefined,
                headers: test.headers || {},
                timeout: 5000 // 5 seconds constraint
            });

            // Status Code matching
            if (response.status === test.expectedStatus) {
                // Future Implementation: Add schema validation logic here (e.g. check response.data matches signature)
                passedCount++;
                execution_logs.push(`✅ [PASS] Expected ${test.expectedStatus}, got ${response.status}`);
            } else {
                failedCount++;
                warnings.push(`Expected status ${test.expectedStatus} on ${test.endpoint}, received ${response.status}`);
                execution_logs.push(`❌ [FAIL] Expected ${test.expectedStatus}, got ${response.status}`);
            }

        } catch (error) {
            // Axios throws on 4xx and 5xx. We need to catch it and check the status.
            if (error.response) {
                if (error.response.status === test.expectedStatus) {
                    passedCount++;
                    execution_logs.push(`✅ [PASS] Expected ${test.expectedStatus}, got ${error.response.status}`);
                } else {
                    failedCount++;
                    warnings.push(`Expected status ${test.expectedStatus} on ${test.endpoint}, received ${error.response.status}`);
                    execution_logs.push(`❌ [FAIL] Expected ${test.expectedStatus}, got ${error.response.status}`);
                }
            } else {
                // Network error, timeout, server crashed
                failedCount++;
                warnings.push(`Request failed on ${test.endpoint}: ${error.message}`);
                execution_logs.push(`🚧 [ERROR] Request failed: ${error.message}`);
            }
        }
    }

    return {
        passedCount,
        failedCount,
        totalTests: tests.length,
        execution_logs: execution_logs.join('\n'),
        warnings
    };
};
