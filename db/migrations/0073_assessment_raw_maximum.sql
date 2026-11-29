-- Store each result's true raw assessment denominator separately from the normalized category maximum.
ALTER TABLE course_assessment_results ADD COLUMN raw_max_points REAL;
UPDATE course_assessment_results
SET raw_max_points=(SELECT a.max_points FROM course_assessments a WHERE a.id=course_assessment_results.assessment_id)
WHERE raw_max_points IS NULL;
