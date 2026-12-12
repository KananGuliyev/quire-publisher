-- Fictional catalog. Load once into a new database, after 01-schema.sql.
START TRANSACTION;

INSERT INTO imprints (imprint_id, name, focus, founded_year) VALUES
    (1, 'Alder & Hart', 'Literary fiction', 1998),
    (2, 'Northline', 'Narrative nonfiction', 2003),
    (3, 'Blue Heron', 'Nature and ecology', 2007),
    (4, 'Meridian', 'Popular science', 2010),
    (5, 'Penny Lantern', 'Children''s books', 2012),
    (6, 'Fieldnote', 'Travel and place', 2014),
    (7, 'Paper Kite', 'Illustrated nonfiction', 2015),
    (8, 'Juniper', 'Craft and home', 2017),
    (9, 'Cove', 'Food and cooking', 2018),
    (10, 'Stillwater', 'Poetry and essays', 2020);

INSERT INTO editors (editor_id, name, email, specialty) VALUES
    (1, 'Amelia Finch', 'amelia.finch@example.test', 'Literary fiction'),
    (2, 'Miles Reed', 'miles.reed@example.test', 'Narrative nonfiction'),
    (3, 'Tessa Park', 'tessa.park@example.test', 'Nature writing'),
    (4, 'Owen Bell', 'owen.bell@example.test', 'Popular science'),
    (5, 'Cleo Hart', 'cleo.hart@example.test', 'Children''s books'),
    (6, 'Simon Moss', 'simon.moss@example.test', 'Travel'),
    (7, 'Lena Pike', 'lena.pike@example.test', 'Design'),
    (8, 'Dylan Lowe', 'dylan.lowe@example.test', 'Craft'),
    (9, 'Maya Hartley', 'maya.hartley@example.test', 'Cookbooks'),
    (10, 'Eva Bloom', 'eva.bloom@example.test', 'Poetry');

INSERT INTO authors (author_id, name, email, home_city) VALUES
    (1, 'Nora Vale', 'nora.vale@example.test', 'Portland'),
    (2, 'Theo Mercer', 'theo.mercer@example.test', 'Boston'),
    (3, 'Sofia Chen', 'sofia.chen@example.test', 'Seattle'),
    (4, 'Eli Boone', 'eli.boone@example.test', 'Denver'),
    (5, 'Mira Salim', 'mira.salim@example.test', 'Chicago'),
    (6, 'Jules Finch', 'jules.finch@example.test', 'Brooklyn'),
    (7, 'Ada Pereira', 'ada.pereira@example.test', 'Providence'),
    (8, 'Leo Dunn', 'leo.dunn@example.test', 'Minneapolis'),
    (9, 'Inez Reyes', 'inez.reyes@example.test', 'Santa Fe'),
    (10, 'Priya Rao', 'priya.rao@example.test', 'Oakland'),
    (11, 'Robin Fox', 'robin.fox@example.test', 'Burlington'),
    (12, 'Sam Ellis', 'sam.ellis@example.test', 'Austin');

INSERT INTO books (book_id, isbn13, title, genre, imprint_id, editor_id, status, list_price) VALUES
    (1, '9781957000015', 'The Orchard at Dusk', 'Literary fiction', 1, 1, 'PRODUCTION', 26.00),
    (2, '9781957000022', 'Walking the Old Coast', 'Memoir', 2, 2, 'EDITING', 24.50),
    (3, '9781957000039', 'The Hidden River', 'Nature', 3, 3, 'PRODUCTION', 27.00),
    (4, '9781957000046', 'Signals from the Deep', 'Popular science', 4, 4, 'PUBLISHED', 28.00),
    (5, '9781957000053', 'The Little Lantern', 'Picture book', 5, 5, 'PUBLISHED', 17.99),
    (6, '9781957000060', 'Postcards from the North', 'Travel', 6, 6, 'EDITING', 22.00),
    (7, '9781957000077', 'A Garden in Ink', 'Illustrated nonfiction', 7, 7, 'PRODUCTION', 32.00),
    (8, '9781957000084', 'Living with Linen', 'Craft', 8, 8, 'EDITING', 23.00),
    (9, '9781957000091', 'The Small Table', 'Cookbook', 9, 9, 'PUBLISHED', 29.95),
    (10, '9781957000107', 'Beneath a Low Sky', 'Poetry', 10, 10, 'PUBLISHED', 16.00),
    (11, '9781957000114', 'Where the Tides Meet', 'Nature', 3, 3, 'EDITING', 25.00),
    (12, '9781957000121', 'The Map Room', 'Literary fiction', 1, 1, 'EDITING', 25.50),
    (13, '9781957000138', 'A House of Weather', 'Literary fiction', 1, 2, 'DRAFT', 25.00),
    (14, '9781957000145', 'The Distance Between Stations', 'Memoir', 2, 6, 'DRAFT', 24.00),
    (15, '9781957000152', 'A Field Guide to Night', 'Popular science', 4, 4, 'DRAFT', 27.50);

INSERT INTO book_authors (book_id, author_id, credit_order) VALUES
    (1,1,1), (1,5,2), (2,2,1), (3,3,1), (3,7,2), (4,4,1),
    (5,5,1), (6,6,1), (7,7,1), (8,8,1), (8,2,2), (9,9,1),
    (10,10,1), (11,11,1), (11,3,2), (12,12,1),
    (13,1,1), (13,12,2), (14,6,1), (15,4,1), (15,9,2);

INSERT INTO publication_plans (book_id, proof_due, release_date, print_run, format) VALUES
    (1, '2026-12-18', '2027-01-19', 2400, 'HARDCOVER'),
    (2, '2027-01-15', '2027-02-23', 1600, 'PAPERBACK'),
    (3, '2027-01-04', '2027-02-02', 2100, 'HARDCOVER'),
    (4, '2026-08-10', '2026-09-08', 3200, 'HARDCOVER'),
    (5, '2026-07-14', '2026-08-11', 2800, 'HARDCOVER'),
    (6, '2027-02-12', '2027-03-16', 1400, 'PAPERBACK'),
    (7, '2027-01-08', '2027-02-09', 1800, 'HARDCOVER'),
    (8, '2027-02-19', '2027-03-23', 1200, 'PAPERBACK'),
    (9, '2026-09-11', '2026-10-13', 3000, 'HARDCOVER'),
    (10, '2026-10-02', '2026-11-03', 1000, 'PAPERBACK'),
    (11, '2027-03-05', '2027-04-06', 1600, 'PAPERBACK'),
    (12, '2027-03-19', '2027-04-20', 1900, 'HARDCOVER');

COMMIT;
