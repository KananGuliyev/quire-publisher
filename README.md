# Quire Publisher

Quire is a Book Publisher course prototype for managing an editorial catalog. It includes searchable titles, ordered author credits, an author directory, release plans, and a publishing dashboard. All sample people, titles, and contact information are fictional.

The project uses Java 17+, Spring Boot 3.5, Spring JDBC, MariaDB 11.4, and browser JavaScript. The [project report](docs/Quire_Publisher_Report.pdf) explains the data model, keys, functional dependencies, SQL, REST API, and verification.

## Run with Docker Compose

Start Docker Desktop or any Docker Engine with the Compose plugin. Clone the repository and start both services:

```sh
git clone https://github.com/KananGuliyev/quire-publisher.git
cd quire-publisher
docker compose up --build
```

Open <http://localhost:8080> when the app finishes starting. Compose loads the sample data on the first launch. A named volume stores later changes. Press Ctrl+C to stop the services and run `docker compose down` to remove the containers while preserving the data. If port 8080 is in use, run `QUIRE_PORT=8081 docker compose up --build` in a POSIX shell and open port 8081.

The [Compose smoke test](https://github.com/KananGuliyev/quire-publisher/actions/workflows/compose.yml) checks a fresh build and the seeded catalog on GitHub Actions.

## Run with a local MariaDB server

Use a dedicated empty database on MariaDB 11.4, Java 17 or later, and Maven 3.9 or later. Create the database and an app account with access to it. The following SQL is for a fresh local demo instance and uses the defaults in `application.properties`.

```sql
CREATE DATABASE quire CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'quire'@'127.0.0.1' IDENTIFIED BY 'quire_local_demo';
GRANT ALL PRIVILEGES ON quire.* TO 'quire'@'127.0.0.1';
```

Load the schema before the sample data and start the app:

```sh
mariadb -h 127.0.0.1 -u quire -p quire < src/main/resources/db/01-schema.sql
mariadb -h 127.0.0.1 -u quire -p quire < src/main/resources/db/02-seed.sql
mvn spring-boot:run
```

Set `DB_URL`, `DB_USER`, and `DB_PASSWORD` if your database settings differ. The local app binds to loopback on port 8080 by default. To build a runnable JAR from the repository, run `mvn package`, then `java -jar target/quire-publisher-1.0.0.jar` with the database running.

## Walk through the prototype

1. Open **Overview** to see the 15 sample titles, 12 authors, 10 imprints, 12 release plans, and status counts.
2. Open **Catalog** and search for `Nora Vale`. The search matches author credits, title text, and ISBN.
3. Open **Authors** to add a contributor. Use **New title** to add a draft with a valid ISBN-13, an imprint, an editor, and at least one author. For a fresh demo, use `9781957000992` as the ISBN.
4. Open the new title to change its status, reorder its credits, or set proof and release dates. Use **Release schedule** to find the plan by date.
5. Open the sample title you created and use **Delete title** to remove it after confirmation. Its credits and plan follow it through cascading foreign keys.

Run the example SQL against a freshly seeded database to reproduce the report results:

```sh
mariadb -h 127.0.0.1 -u quire -p quire < src/main/resources/db/03-queries.sql
```

This is a single-user local demo with fictional records and without account management. The default database password is for local setup. The project brief lists Book Publisher as an option and requires instructor approval of the chosen topic.
