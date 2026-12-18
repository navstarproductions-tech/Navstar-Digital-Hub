-- Exam timetable venue is stored with each scheduled examination paper.
ALTER TABLE course_assessments ADD COLUMN venue TEXT NOT NULL DEFAULT '';
