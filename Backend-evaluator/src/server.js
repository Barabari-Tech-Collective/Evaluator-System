import "dotenv/config";
import Fastify from "fastify";
import multipart from "@fastify/multipart";
import evaluatorModule from "./modules/evaluateModule.js";
import "./workers/evaluationWorker.js"; // Starts the BullMQ worker in the same process

const fastify = Fastify({
    logger: true,
    routerOptions: {
        maxParamLength: 2000
    }
});

fastify.register(multipart, {
    limits: {
        fileSize: 50 * 1024 * 1024 // 50MB
    }
});

fastify.register(evaluatorModule);

const start = async () => {
    try {
        const port = process.env.PORT || 3000;
        await fastify.listen({ port, host: '0.0.0.0' });
        console.log(`Backend Evaluator Orchestrator running on port ${port}`);
    } catch (err) {
        fastify.log.error(err);
        process.exit(1);
    }
};

start();
