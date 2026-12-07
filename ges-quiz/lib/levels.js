// Safe to import from the browser: no database code in here.
export const OPEN_LEVELS = ['100']; // levels students can pick right now. Add '200' here when those courses are ready.
export const ALL_LEVELS = ['100', '200', '300', '400', '500', '600'];
export const SEMESTERS = [['first', 'First semester'], ['second', 'Second semester']];
export const semesterName = (s) => (SEMESTERS.find(([k]) => k === s) || [])[1] || '';