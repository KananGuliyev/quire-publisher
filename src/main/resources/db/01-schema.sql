-- Run with the quire database selected.
CREATE TABLE imprints (
    imprint_id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(80) NOT NULL UNIQUE,
    focus VARCHAR(100) NOT NULL,
    founded_year SMALLINT NOT NULL,
    CONSTRAINT ck_imprint_year CHECK (founded_year BETWEEN 1800 AND 2100)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE editors (
    editor_id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(160) NOT NULL UNIQUE,
    specialty VARCHAR(100) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE authors (
    author_id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(160) NOT NULL UNIQUE,
    home_city VARCHAR(100) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE books (
    book_id BIGINT AUTO_INCREMENT PRIMARY KEY,
    isbn13 CHAR(13) NOT NULL UNIQUE,
    title VARCHAR(150) NOT NULL,
    genre VARCHAR(60) NOT NULL,
    imprint_id BIGINT NOT NULL,
    editor_id BIGINT NOT NULL,
    status VARCHAR(12) NOT NULL,
    list_price DECIMAL(7,2) NOT NULL,
    FOREIGN KEY (imprint_id) REFERENCES imprints(imprint_id),
    FOREIGN KEY (editor_id) REFERENCES editors(editor_id),
    CONSTRAINT ck_book_isbn CHECK (isbn13 REGEXP '^[0-9]{13}$'),
    CONSTRAINT ck_book_status CHECK (status IN ('DRAFT','EDITING','PRODUCTION','PUBLISHED')),
    CONSTRAINT ck_book_price CHECK (list_price >= 0),
    INDEX ix_books_status_imprint (status, imprint_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE book_authors (
    book_id BIGINT NOT NULL,
    author_id BIGINT NOT NULL,
    credit_order SMALLINT NOT NULL,
    PRIMARY KEY (book_id, author_id),
    UNIQUE (book_id, credit_order),
    FOREIGN KEY (book_id) REFERENCES books(book_id) ON DELETE CASCADE,
    FOREIGN KEY (author_id) REFERENCES authors(author_id),
    CONSTRAINT ck_credit_order CHECK (credit_order > 0),
    INDEX ix_credits_author (author_id, book_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE publication_plans (
    book_id BIGINT PRIMARY KEY,
    proof_due DATE NOT NULL,
    release_date DATE NOT NULL,
    print_run INTEGER NOT NULL,
    format VARCHAR(12) NOT NULL,
    FOREIGN KEY (book_id) REFERENCES books(book_id) ON DELETE CASCADE,
    CONSTRAINT ck_plan_dates CHECK (proof_due <= release_date),
    CONSTRAINT ck_plan_print_run CHECK (print_run BETWEEN 1 AND 1000000),
    CONSTRAINT ck_plan_format CHECK (format IN ('HARDCOVER','PAPERBACK')),
    INDEX ix_plan_release (release_date, book_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
