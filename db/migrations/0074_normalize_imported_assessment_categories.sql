-- Enforce the Navstar category mapping for imported and native assessment types.
-- Assignments are CAT by default in the assignment importer; practical assignments remain explicitly Practical.
-- Final exam assessment records always contribute to the Final category.
UPDATE course_assessments
SET marks_category = CASE
  WHEN lower(COALESCE(assessment_type,'')) = 'practical' THEN 'Practical'
  WHEN lower(COALESCE(assessment_type,'')) IN ('cat','test') THEN 'CAT'
  WHEN lower(COALESCE(assessment_type,'')) IN ('exam','final','final_exam','final exam') THEN 'Final'
  ELSE marks_category
END
WHERE lower(COALESCE(assessment_type,'')) IN ('practical','cat','test','exam','final','final_exam','final exam');
