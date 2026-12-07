import { unlink } from "node:fs/promises";

import cloudinary from "../utils/cloudinary.ts";

export const addFileToCloudinary = async (file: Express.Multer.File) => {
  const { secure_url, public_id } = await cloudinary.uploader.upload(
    file.path,
    {
      folder: "announcements_api",
    },
  );
  await unlink(file.path);

  return { secure_url, public_id };
};

export const deleteFileFromCloudinary = async (publicId: string) => {
  await cloudinary.uploader.destroy(publicId);
};
