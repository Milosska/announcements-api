import { type Request, type Response, type NextFunction } from "express";
import fs from "node:fs";
import multer from "multer";
import createHttpError from "http-errors";
import { randomUUID } from "node:crypto";

const allowedMimeTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];

// Safety net: when the response is finished, the temporary file is removed
// even if the request failed (validation error, 403, Cloudinary error, ...).
const cleanupTempFile = (req: Request, res: Response, next: NextFunction) => {
  res.on("finish", async () => {
    if (!req.file?.path) return;

    try {
      await fs.promises.unlink(req.file.path);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
        req.log.warn({ err: error }, "Could not remove temp file");
      }
    }
  });

  next();
};

const multerUpload = multer({
  storage: multer.diskStorage({
    destination: "uploads/",
    filename: (_req, file, callback) => {
      const filename = `${randomUUID()}_${file.originalname}`;
      callback(null, filename);
    },
  }),
  limits: {
    fileSize: 1024 * 1024 * 5,
  },
  fileFilter: (_req, file, callback) => {
    if (!allowedMimeTypes.includes(file.mimetype)) {
      return callback(
        createHttpError(
          422,
          "Only .jpg, .jpeg, .png and .webp files are allowed",
        ),
      );
    }

    callback(null, true);
  },
});

export const upload = (fieldName: string) => [
  cleanupTempFile,
  multerUpload.single(fieldName),
];

export default upload;
