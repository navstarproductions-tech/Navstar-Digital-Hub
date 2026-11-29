-- Correct legacy assessments that inherited the schema default "Final" instead of their type category.
-- Existing manually selected categories are preserved.
UPDATE course_assessments
SET marks_category = CASE
  WHEN assessment_type = 'practical' THEN 'Practical'
  WHEN assessment_type IN ('cat','test') THEN 'CAT'
  ELSE marks_category
END
WHERE marks_category = 'Final'
  AND assessment_type IN ('practical','cat','test');
