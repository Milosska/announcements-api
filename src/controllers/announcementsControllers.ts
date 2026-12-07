import { type Request, type Response } from "express";
import createHttpError from "http-errors";

import prisma from "../../prisma/client.ts";

import {
  addFileToCloudinary,
  deleteFileFromCloudinary,
} from "../services/cloudinaryService.ts";

export const getAnnouncements = async (req: Request, res: Response) => {
  const { page = 1, limit = 10, sort = "newest", search } = res.locals.query;
  const skip = (page - 1) * limit;

  const [announcements, total] = await Promise.all([
    prisma.announcement.findMany({
      where: {
        title: {
          contains: search,
          mode: "insensitive",
        },
      },
      skip,
      take: limit,
      orderBy: {
        createdAt: sort === "newest" ? "desc" : "asc",
      },
      omit: {
        userId: true,
      },
      include: {
        user: {
          omit: {
            password: true,
            createdAt: true,
            updatedAt: true,
          },
        },
      },
    }),
    prisma.announcement.count({
      where: {
        title: {
          contains: search,
          mode: "insensitive",
        },
      },
    }),
  ]);

  res.json({
    data: announcements,
    pagination: {
      total,
      totalPages: Math.ceil(total / limit),
      page,
      perPage: limit,
    },
  });
};

export const getAnnouncementById = async (req: Request, res: Response) => {
  const announcementId = res.locals.params.id;

  const announcement = await prisma.announcement.findUnique({
    where: {
      id: announcementId,
    },
    omit: {
      userId: true,
    },
    include: {
      user: {
        omit: { password: true, createdAt: true, updatedAt: true },
      },
    },
  });

  if (!announcement) {
    req.log.warn(
      `Announcement lookup failed: announcement ${announcementId} is not found`,
    );
    throw createHttpError(404, "Announsment with provided id is not found");
  }

  res.json({ ...announcement });
};

export const postAnnouncement = async (req: Request, res: Response) => {
  let image_cloudinary_url = null;
  let image_public_id = null;

  if (req.file) {
    const { secure_url, public_id } = await addFileToCloudinary(req.file);
    image_cloudinary_url = secure_url;
    image_public_id = public_id;

    req.log.info(
      `Image ${req.file.filename} was saved on cloudinary with url ${image_cloudinary_url}`,
    );
  }

  const announcement = await prisma.announcement.create({
    data: {
      ...req.body,
      userId: req.user!.id,
      imageUrl: image_cloudinary_url,
      imagePublicId: image_public_id,
    },
    include: {
      user: {
        omit: {
          password: true,
          createdAt: true,
          updatedAt: true,
        },
      },
    },
    omit: {
      userId: true,
    },
  });

  req.log.info(
    `User ${req.user!.id} successfully created announcement ${announcement.id}.`,
  );

  res.status(201).json(announcement);
};

export const updateAnnouncement = async (req: Request, res: Response) => {
  const hasBodyUpdates = Object.keys(req.body).length > 0;
  const hasImage = Boolean(req.file);

  if (!hasBodyUpdates && !hasImage) {
    throw createHttpError(422, "At least one field must be provided");
  }

  const announcementId = res.locals.params.id;

  const announcement = await prisma.announcement.findUnique({
    where: {
      id: announcementId,
    },
  });

  if (!announcement) {
    req.log.warn(
      `Announcement lookup failed: announcement ${announcementId} is not found`,
    );
    throw createHttpError(404, "Announsment with provided id is not found");
  }

  if (announcement.userId !== req.user!.id) {
    req.log.warn(
      `Announcement access denied: user ${req.user!.id} is not the owner of announcement ${announcementId}`,
    );
    throw createHttpError(403, "Access denied");
  }

  let image_cloudinary_url = null;
  let image_public_id = null;

  if (req.file) {
    const { secure_url, public_id } = await addFileToCloudinary(req.file);
    image_cloudinary_url = secure_url;
    image_public_id = public_id;

    req.log.info(
      `Image ${req.file.filename} was saved on cloudinary with url ${image_cloudinary_url}`,
    );
  }

  if (announcement.imagePublicId) {
    await deleteFileFromCloudinary(announcement.imagePublicId);

    req.log.info(
      `Redundant image with public id ${announcement.imagePublicId} was deleted from cloudinary`,
    );
  }

  const newAnnouncement = await prisma.announcement.update({
    where: {
      id: announcement.id,
    },
    data: {
      ...req.body,
      imageUrl: image_cloudinary_url,
      imagePublicId: image_public_id,
    },
    include: {
      user: {
        omit: {
          password: true,
          createdAt: true,
          updatedAt: true,
        },
      },
    },
    omit: {
      userId: true,
    },
  });

  req.log.info(
    `User ${req.user!.id} successfully updated announcement ${newAnnouncement.id}.`,
  );

  res.json(newAnnouncement);
};

export const deleteAnnouncement = async (req: Request, res: Response) => {
  const announcementId = res.locals.params.id;

  const announcement = await prisma.announcement.findUnique({
    where: {
      id: announcementId,
    },
  });

  if (!announcement) {
    req.log.warn(
      `Announcement lookup failed: announcement ${announcementId} is not found`,
    );
    throw createHttpError(404, "Announsment with provided id is not found");
  }

  if (announcement.userId !== req.user!.id) {
    req.log.warn(
      `Announcement access denied: user ${req.user!.id} is not the owner of announcement ${announcementId}`,
    );
    throw createHttpError(403, "Access denied");
  }

  await prisma.announcement.delete({
    where: {
      id: announcementId,
    },
  });

  req.log.info(
    `User ${req.user!.id} successfully removed announcement ${announcementId}.`,
  );

  if (announcement.imagePublicId) {
    await deleteFileFromCloudinary(announcement.imagePublicId);

    req.log.info(
      `Redundant image with public id ${announcement.imagePublicId} was deleted from cloudinary`,
    );
  }

  res.status(204).end();
};
