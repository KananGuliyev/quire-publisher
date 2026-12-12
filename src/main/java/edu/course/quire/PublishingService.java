package edu.course.quire;

import static edu.course.quire.ApiModels.*;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class PublishingService {
    private static final String BOOK_FROM = """
            FROM books b
            JOIN imprints i ON i.imprint_id = b.imprint_id
            JOIN editors e ON e.editor_id = b.editor_id
            LEFT JOIN publication_plans p ON p.book_id = b.book_id
            """;

    private static final String BOOK_SELECT = """
            SELECT b.book_id, b.isbn13, b.title, b.genre, b.status, b.list_price,
                   b.imprint_id, i.name AS imprint, b.editor_id, e.name AS editor, p.release_date,
                   COALESCE((
                       SELECT GROUP_CONCAT(a.name ORDER BY ba.credit_order SEPARATOR ', ')
                       FROM book_authors ba JOIN authors a ON a.author_id = ba.author_id
                       WHERE ba.book_id = b.book_id
                   ), '') AS author_names
            """ + BOOK_FROM;

    private static final String BOOK_FILTER = """
            WHERE (:status IS NULL OR b.status = :status)
              AND (:imprintId IS NULL OR b.imprint_id = :imprintId)
              AND (:q = '' OR LOCATE(LOWER(:q), LOWER(b.title)) > 0
                  OR LOCATE(:q, b.isbn13) > 0
                  OR EXISTS (
                      SELECT 1 FROM book_authors ba JOIN authors a ON ba.author_id = a.author_id
                      WHERE ba.book_id = b.book_id AND LOCATE(LOWER(:q), LOWER(a.name)) > 0
                  ))
            """;

    private static final String RELEASE_SELECT = """
            SELECT b.book_id, b.title, i.name AS imprint, b.status,
                   p.proof_due, p.release_date, p.print_run, p.format
            FROM publication_plans p
            JOIN books b ON b.book_id = p.book_id
            JOIN imprints i ON i.imprint_id = b.imprint_id
            """;

    private static final RowMapper<BookView> BOOK_MAPPER = (row, n) -> new BookView(
            row.getLong("book_id"), row.getString("isbn13"), row.getString("title"),
            row.getString("genre"), row.getLong("imprint_id"), row.getString("imprint"),
            row.getLong("editor_id"), row.getString("editor"), Status.valueOf(row.getString("status")),
            row.getBigDecimal("list_price"), row.getString("author_names"), date(row, "release_date"));

    private static final RowMapper<Release> RELEASE_MAPPER = (row, n) -> new Release(
            row.getLong("book_id"), row.getString("title"), row.getString("imprint"),
            Status.valueOf(row.getString("status")), date(row, "proof_due"), date(row, "release_date"),
            row.getInt("print_run"), Format.valueOf(row.getString("format")));

    private final NamedParameterJdbcTemplate sql;

    public PublishingService(NamedParameterJdbcTemplate sql) {
        this.sql = sql;
    }

    @Transactional(readOnly = true)
    public BookPage books(String query, Status status, Long imprintId, int page, int size) {
        var parameters = new MapSqlParameterSource()
                .addValue("q", query.strip())
                .addValue("status", status == null ? null : status.name())
                .addValue("imprintId", imprintId)
                .addValue("size", size)
                .addValue("offset", (page - 1) * size);
        long total = sql.queryForObject("SELECT COUNT(*) " + BOOK_FROM + BOOK_FILTER, parameters, Long.class);
        var result = sql.query(BOOK_SELECT + BOOK_FILTER
                + "ORDER BY b.title, b.book_id LIMIT :size OFFSET :offset", parameters, BOOK_MAPPER);
        return new BookPage(result, total, page, size);
    }

    @Transactional(readOnly = true)
    public BookDetail book(long id) {
        var bind = params("id", id);
        var books = sql.query(BOOK_SELECT + "WHERE b.book_id = :id", bind, BOOK_MAPPER);
        if (books.isEmpty()) {
            throw missingBook();
        }
        var credits = sql.queryForList(
                "SELECT author_id FROM book_authors WHERE book_id = :id ORDER BY credit_order",
                bind, Long.class);
        var plans = sql.query("""
                SELECT proof_due, release_date, print_run, format
                FROM publication_plans WHERE book_id = :id
                """, bind, (row, n) -> new Plan(date(row, "proof_due"), date(row, "release_date"),
                row.getInt("print_run"), Format.valueOf(row.getString("format"))));
        return new BookDetail(books.get(0), credits, plans.isEmpty() ? null : plans.get(0));
    }

    @Transactional
    public BookDetail createBook(BookInput input) {
        validateBook(input);
        var keys = new GeneratedKeyHolder();
        sql.update("""
                INSERT INTO books (isbn13, title, genre, imprint_id, editor_id, status, list_price)
                VALUES (:isbn, :title, :genre, :imprint, :editor, :status, :price)
                """, fields(input), keys, new String[] { "book_id" });
        long id = keys.getKey().longValue();
        saveChildren(id, input);
        return book(id);
    }

    @Transactional
    public BookDetail updateBook(long id, BookInput input) {
        if (sql.queryForList("SELECT book_id FROM books WHERE book_id = :id FOR UPDATE",
                params("id", id), Long.class).isEmpty()) {
            throw missingBook();
        }
        validateBook(input);
        sql.update("""
                UPDATE books SET isbn13 = :isbn, title = :title, genre = :genre,
                    imprint_id = :imprint, editor_id = :editor, status = :status, list_price = :price
                WHERE book_id = :id
                """, fields(input).addValue("id", id));
        sql.update("DELETE FROM book_authors WHERE book_id = :id", params("id", id));
        sql.update("DELETE FROM publication_plans WHERE book_id = :id", params("id", id));
        saveChildren(id, input);
        return book(id);
    }

    @Transactional
    public void deleteBook(long id) {
        if (sql.update("DELETE FROM books WHERE book_id = :id", params("id", id)) == 0) {
            throw missingBook();
        }
    }

    @Transactional(readOnly = true)
    public Lookups lookups() {
        RowMapper<Choice> choice = (row, n) -> new Choice(row.getLong(1), row.getString(2));
        return new Lookups(
                sql.query("SELECT imprint_id, name FROM imprints ORDER BY name, imprint_id", choice),
                sql.query("SELECT editor_id, name FROM editors ORDER BY name, editor_id", choice),
                sql.query("SELECT author_id, name FROM authors ORDER BY name, author_id", choice));
    }

    public List<Author> authors(String query) {
        return sql.query("""
                SELECT a.author_id, a.name, a.email, a.home_city, COUNT(ba.book_id) AS title_count
                FROM authors a LEFT JOIN book_authors ba ON ba.author_id = a.author_id
                WHERE :q = '' OR LOCATE(LOWER(:q), LOWER(a.name)) > 0
                   OR LOCATE(LOWER(:q), LOWER(a.home_city)) > 0
                GROUP BY a.author_id, a.name, a.email, a.home_city
                ORDER BY a.name, a.author_id
                """, params("q", query.strip()), (row, n) -> new Author(
                row.getLong("author_id"), row.getString("name"), row.getString("email"),
                row.getString("home_city"), row.getLong("title_count")));
    }

    @Transactional
    public Author createAuthor(AuthorInput input) {
        var keys = new GeneratedKeyHolder();
        var name = input.name().strip();
        var email = input.email().strip().toLowerCase(Locale.ROOT);
        var city = input.homeCity().strip();
        sql.update("INSERT INTO authors (name, email, home_city) VALUES (:name, :email, :city)",
                params("name", name).addValue("email", email).addValue("city", city),
                keys, new String[] { "author_id" });
        return new Author(keys.getKey().longValue(), name, email, city, 0);
    }

    public List<Release> releases(LocalDate from, LocalDate to) {
        if (from != null && to != null && from.isAfter(to)) {
            throw badRequest("The start date must be on or before the end date.");
        }
        return sql.query(RELEASE_SELECT + """
                WHERE (:fromDate IS NULL OR p.release_date >= :fromDate)
                  AND (:toDate IS NULL OR p.release_date <= :toDate)
                ORDER BY p.release_date, b.title, b.book_id
                """, params("fromDate", from).addValue("toDate", to), RELEASE_MAPPER);
    }

    @Transactional(readOnly = true)
    public Overview overview() {
        var totals = sql.queryForObject("""
                SELECT (SELECT COUNT(*) FROM books) AS titles,
                       (SELECT COUNT(*) FROM authors) AS authors,
                       (SELECT COUNT(*) FROM imprints) AS imprints,
                       (SELECT COUNT(*) FROM publication_plans) AS plans
                """, new MapSqlParameterSource(), (row, n) -> new Totals(
                row.getLong("titles"), row.getLong("authors"), row.getLong("imprints"), row.getLong("plans")));
        var stages = sql.query("SELECT status, COUNT(*) AS title_count FROM books GROUP BY status",
                (row, n) -> new StageCount(Status.valueOf(row.getString("status")), row.getLong("title_count")));
        var imprints = sql.query("""
                SELECT i.imprint_id, i.name, i.focus, COUNT(b.book_id) AS title_count,
                       COALESCE(SUM(p.print_run), 0) AS planned_copies
                FROM imprints i
                LEFT JOIN books b ON b.imprint_id = i.imprint_id
                LEFT JOIN publication_plans p ON p.book_id = b.book_id
                GROUP BY i.imprint_id, i.name, i.focus
                ORDER BY title_count DESC, i.name, i.imprint_id
                """, (row, n) -> new ImprintSummary(
                row.getLong("imprint_id"), row.getString("name"), row.getString("focus"),
                row.getLong("title_count"), row.getLong("planned_copies")));
        var upcoming = sql.query(RELEASE_SELECT + """
                WHERE p.release_date >= CURRENT_DATE AND b.status <> 'PUBLISHED'
                ORDER BY p.release_date, b.title, b.book_id LIMIT 4
                """, RELEASE_MAPPER);
        return new Overview(totals, stages, imprints, upcoming);
    }

    private void validateBook(BookInput input) {
        int total = 0;
        for (int index = 0; index < 13; index++) {
            int weight = index % 2 == 0 ? 1 : 3;
            total += (input.isbn13().charAt(index) - '0') * weight;
        }
        if (total % 10 != 0) {
            throw badRequest("Enter an ISBN-13 with a valid check digit.");
        }
        if (new HashSet<>(input.authorIds()).size() != input.authorIds().size()) {
            throw badRequest("Choose each author at most once.");
        }
        long authors = sql.queryForObject("SELECT COUNT(*) FROM authors WHERE author_id IN (:ids)",
                params("ids", input.authorIds()), Long.class);
        if (authors != input.authorIds().size()) {
            throw badRequest("Select authors from the directory.");
        }
        if (input.plan() != null && input.plan().proofDue().isAfter(input.plan().releaseDate())) {
            throw badRequest("Proofs must be due on or before the release date.");
        }
    }

    private void saveChildren(long bookId, BookInput input) {
        for (int index = 0; index < input.authorIds().size(); index++) {
            sql.update("""
                    INSERT INTO book_authors (book_id, author_id, credit_order)
                    VALUES (:book, :author, :credit)
                    """, params("book", bookId).addValue("author", input.authorIds().get(index))
                    .addValue("credit", index + 1));
        }
        var plan = input.plan();
        if (plan != null) {
            sql.update("""
                    INSERT INTO publication_plans (book_id, proof_due, release_date, print_run, format)
                    VALUES (:book, :proof, :release, :copies, :format)
                    """, params("book", bookId).addValue("proof", plan.proofDue())
                    .addValue("release", plan.releaseDate()).addValue("copies", plan.printRun())
                    .addValue("format", plan.format().name()));
        }
    }

    private static MapSqlParameterSource fields(BookInput input) {
        return params("isbn", input.isbn13()).addValue("title", input.title().strip())
                .addValue("genre", input.genre().strip()).addValue("imprint", input.imprintId())
                .addValue("editor", input.editorId()).addValue("status", input.status().name())
                .addValue("price", input.listPrice());
    }

    private static LocalDate date(ResultSet row, String column) throws SQLException {
        return row.getObject(column, LocalDate.class);
    }

    private static MapSqlParameterSource params(String key, Object value) {
        return new MapSqlParameterSource(key, value);
    }

    private static ResponseStatusException missingBook() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "This title was not found.");
    }

    private static ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
