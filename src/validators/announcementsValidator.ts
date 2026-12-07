import { z } from "./config.ts";
import { meSchema } from "./authValidator.ts";

export const getAnnouncementsQuerySchema = z.object({
  search: z.string().trim().optional(),
  sort: z.enum(["newest", "oldest"]).default("newest"),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().default(10),
});

export const getAnnouncementParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const createAnnouncementSchema = z.object({
  title: z.string().min(5).max(50).openapi({
    example: "Vintage wooden desk",
  }),
  description: z.string().min(10).max(500).openapi({
    example:
      "A well-maintained wooden desk with two drawers, ideal for a home office.",
  }),
  price: z.coerce.number().positive().openapi({
    example: 4500,
  }),
  category: z.enum(["sale", "service", "job", "other"]).openapi({
    example: "sale",
  }),
  image: z.file().optional().openapi({
    type: "string",
    format: "binary",
    description: "Announcement image",
  }),
});

export const updateAnnouncementSchema = createAnnouncementSchema.partial();

export const announcementSchema = z.object({
  id: z.number().positive(),
  ...createAnnouncementSchema.omit({ image: true }).shape,
  imageUrl: z.url().optional().openapi({
    example:
      "https://res.cloudinary.com/demo/image/upload/v1690000000/announcements/sample.jpg",
  }),
  imagePublicId: z.string().optional().openapi({
    example: "announcements/sample",
  }),
  createdAt: z.date(),
  updatedAt: z.date(),
  user: meSchema.omit({ createdAt: true, updatedAt: true }),
});

export const paginatedAnnouncementsSchema = z.object({
  data: z.array(announcementSchema),
  pagination: z.object({
    total: z.number().int().openapi({
      example: 30,
    }),
    totalPages: z.number().int().openapi({
      example: 3,
    }),
    page: getAnnouncementsQuerySchema.shape.page,
    perPage: getAnnouncementsQuerySchema.shape.limit,
  }),
});
