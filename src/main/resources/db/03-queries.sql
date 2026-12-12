-- Run after loading the original seed. Run these queries individually or as a file.

-- 1. Scheduled releases in Q1 2027, in calendar order.
SELECT b.title, i.name AS imprint, p.release_date, p.print_run
FROM publication_plans p
JOIN books b ON b.book_id = p.book_id
JOIN imprints i ON i.imprint_id = b.imprint_id
WHERE p.release_date >= '2027-01-01' AND p.release_date < '2027-04-01'
ORDER BY p.release_date, b.title;

-- 2. Editorial workload and planned print copies by imprint.
SELECT i.name AS imprint, COUNT(b.book_id) AS titles,
       COALESCE(SUM(p.print_run), 0) AS planned_copies
FROM imprints i
LEFT JOIN books b ON b.imprint_id = i.imprint_id
LEFT JOIN publication_plans p ON p.book_id = b.book_id
GROUP BY i.imprint_id, i.name
ORDER BY titles DESC, i.name;

-- 3. Authors credited on at least two distinct titles.
SELECT a.name AS author, COUNT(ba.book_id) AS credited_titles
FROM authors a
JOIN book_authors ba ON ba.author_id = a.author_id
GROUP BY a.author_id, a.name
HAVING COUNT(ba.book_id) >= 2
ORDER BY credited_titles DESC, a.name;

-- 4. Draft titles without a release plan.
SELECT b.title, e.name AS editor
FROM books b
JOIN editors e ON e.editor_id = b.editor_id
WHERE b.status = 'DRAFT'
  AND NOT EXISTS (
      SELECT 1 FROM publication_plans p WHERE p.book_id = b.book_id
  )
ORDER BY b.title;
