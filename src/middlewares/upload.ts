import multer from "multer";
import createHttpError from "http-errors";
import { randomUUID } from "node:crypto";

const allowedMimeTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];

const upload = multer({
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

export default upload;
