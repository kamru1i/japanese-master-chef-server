const { z } = require("zod");

const likeSchema = z.object({
  action: z.enum(["like", "unlike"]).default("like"),
});

const reviewSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(80, "Name is too long"),
  designation: z
    .string()
    .trim()
    .min(2, "Designation must be at least 2 characters")
    .max(80, "Designation is too long")
    .default("Food Enthusiast"),
  chefName: z.string().trim().max(100, "Chef name is too long").optional(),
  review: z
    .string()
    .trim()
    .min(10, "Review must be at least 10 characters")
    .max(1000, "Review must be under 1000 characters"),
  rating: z.coerce
    .number()
    .min(1, "Rating must be between 1 and 5")
    .max(5, "Rating must be between 1 and 5"),
});

const newsletterSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Please provide a valid email address")
    .max(160, "Email is too long"),
});

const contactSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(100, "Name is too long"),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Please provide a valid email address")
    .max(160, "Email is too long"),
  number: z
    .string()
    .trim()
    .min(5, "Phone number must be at least 5 characters")
    .max(30, "Phone number is too long"),
  message: z
    .string()
    .trim()
    .min(10, "Message must be at least 10 characters")
    .max(2000, "Message must be under 2000 characters"),
});

function formatZodError(error) {
  const issues = error?.issues || [];
  if (issues.length === 0) return "Invalid request payload";
  return issues[0].message || "Invalid request payload";
}

module.exports = {
  likeSchema,
  reviewSchema,
  newsletterSchema,
  contactSchema,
  formatZodError,
};
