import { z } from "zod";

export const rubricCriteriaSchema = z.object({
  name: z.string().min(1),
  weight: z.number().positive(),
});

export const rubricSchema = z.object({
  criteria: z.array(rubricCriteriaSchema).min(1),
});

export const evaluationSchema = z.object({
  assignment_id:       z.string().min(1),
  student_id:          z.string().min(1),
  submission_zip_path: z.union([z.string(), z.array(z.string())]).optional(),
  rubric_json:         rubricSchema,
  evaluator_type:      z.string().optional(),
  reference_project:   z.string().optional(),
});
