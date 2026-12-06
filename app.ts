import express from "express";
import type { NextFunction, Request, Response } from "express";
import swaggerUi from "swagger-ui-express";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import cors from "cors";
import rateLimit from "express-rate-limit";
import { pinoHttp } from "pino-http";

import logger from "./src/logger.ts";

import { generateOpenApiDocument } from "./src/openapi.ts";

import authRouter from "./src/routes/authRouter.ts";
import announcementsRouter from "./src/routes/announcementsRouter.ts";

const app = express();

const allowedOrigins = process.env.ALLOWED_ORIGINS?.split(",") || [];

app.use(
  helmet({
    contentSecurityPolicy: false,
  }),
);
app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  }),
);

app.use(express.json());
app.use(cookieParser());
app.use(pinoHttp({ logger }));

const openApiDocument = generateOpenApiDocument();
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(openApiDocument));

// Routers
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Too many attempts, please try again later" },
});

app.use("/auth", authLimiter, authRouter);
app.use("/announcements", announcementsRouter);

// 404 Not Found handler - must be after all routes
app.use((req: Request, res: Response) => {
  req.log.warn(
    {
      requestId: req.id,
      method: req.method,
      url: req.originalUrl,
    },
    "Route not found",
  );

  res.status(404).json({ error: "Not found" });
});

// Error handling middleware
app.use((err: any, req: Request, res: Response, _next: NextFunction) => {
  console.error(err);

  if (err.type === "entity.parse.failed") {
    req.log.warn("Invalid JSON request body");
    return res.status(400).json({
      error: "Validation failed",
      details: {
        body: ["Invalid JSON format in request body"],
      },
    });
  }

  if (err.status && err.status >= 400 && err.status < 500) {
    return res.status(err.status).json({ error: err.message });
  }

  if (err.code === "P2025") {
    req.log.error(
      { requestId: req.id, prismaCode: err.code },
      "Database record not found",
    );
    return res.status(404).json({ error: "Resource not found" });
  }

  if (err.code === "P2002") {
    req.log.error(
      { requestId: req.id, prismaCode: err.code },
      "Database unique constraint violation",
    );
    return res.status(409).json({ error: "Unique constraint violation" });
  }

  if (err.code === "P2003") {
    req.log.error(
      { requestId: req.id, prismaCode: err.code },
      "Database foreign key constraint violation",
    );
    return res.status(400).json({ error: "Foreign key constraint failed" });
  }

  req.log.error(
    {
      err,
      requestId: req.id,
      method: req.method,
      url: req.originalUrl,
    },
    "Unhandled server error",
  );
  res.status(500).json({ error: "Internal server error" });
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(
    `Server is running on port ${PORT}: http://localhost:${PORT}/api-docs`,
  );
});
