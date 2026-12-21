import type { FastifyInstance } from "fastify";
import { AppError } from "../utils/errors.js";

export function registerErrorHandler(app: FastifyInstance): void {
  app.setNotFoundHandler((request, reply) => {
    reply.code(404).send({
      code: "NOT_FOUND",
      error: "The requested API endpoint does not exist.",
      requestId: request.id,
    });
  });

  app.setErrorHandler((err: unknown, request, reply) => {
    const requestId = request.id;

    if (err instanceof AppError) {
      return reply.code(err.httpStatus).send({
        code: err.code,
        error: err.message,
        requestId,
        ...(err.issues ? { issues: err.issues } : {}),
      });
    }

    const fastifyErr = err as { statusCode?: number; code?: string };

    if (fastifyErr?.code === "FST_ERR_CTP_BODY_TOO_LARGE" || fastifyErr?.statusCode === 413) {
      return reply.code(413).send({
        code: "INPUT_TOO_LARGE",
        error: "Request body exceeds the maximum allowed size.",
        requestId,
      });
    }

    if (
      fastifyErr?.code === "FST_ERR_CTP_INVALID_JSON_BODY" ||
      fastifyErr?.code === "FST_ERR_CTP_EMPTY_JSON_BODY" ||
      fastifyErr?.statusCode === 400
    ) {
      return reply.code(400).send({
        code: "INVALID_REQUEST",
        error: "Request body must be valid JSON.",
        requestId,
      });
    }

    // Never expose internal exception messages or stack traces to callers
    request.log.error({ err, requestId }, "Unhandled API error");
    return reply.code(500).send({
      code: "INTERNAL_ERROR",
      error: "An unexpected server error occurred. Please try again.",
      requestId,
    });
  });
}
