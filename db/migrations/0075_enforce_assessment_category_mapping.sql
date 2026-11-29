-- Assessment categories are fixed by assessment type, while every assignment contributes to CAT.
UPDATE course_assessments SET marks_category = CASE WHEN lower(COALESCE(assessment_type,''))='practical' THEN 'Practical' WHEN lower(COALESCE(assessment_type,'')) IN ('cat','test') THEN 'CAT' ELSE 'Final' END;
UPDATE course_assignments SET marks_category='CAT' WHERE COALESCE(marks_category,'')<>'CAT';
