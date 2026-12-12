package edu.course.quire;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

public final class ApiModels {
    private ApiModels() {}

    public enum Status { DRAFT, EDITING, PRODUCTION, PUBLISHED }
    public enum Format { HARDCOVER, PAPERBACK }

    public record Choice(long id, String name) {}
    public record Lookups(List<Choice> imprints, List<Choice> editors, List<Choice> authors) {}

    public record BookInput(
            @NotBlank @Pattern(regexp = "[0-9]{13}", message = "must contain 13 digits") String isbn13,
            @NotBlank @Size(max = 150) String title,
            @NotBlank @Size(max = 60) String genre,
            @NotNull @Positive Long imprintId,
            @NotNull @Positive Long editorId,
            @NotNull Status status,
            @NotNull @DecimalMin("0.00") @Digits(integer = 5, fraction = 2) BigDecimal listPrice,
            @NotNull @Size(min = 1, max = 12) List<@NotNull @Positive Long> authorIds,
            @Valid Plan plan
    ) {}

    public record Plan(
            @NotNull LocalDate proofDue,
            @NotNull LocalDate releaseDate,
            @NotNull @Positive @Max(1_000_000) Integer printRun,
            @NotNull Format format
    ) {}

    public record BookView(long id, String isbn13, String title, String genre,
                           long imprintId, String imprint, long editorId, String editor,
                           Status status, BigDecimal listPrice, String authorNames, LocalDate releaseDate) {}

    public record BookPage(List<BookView> items, long total, int page, int size) {}
    public record BookDetail(BookView book, List<Long> authorIds, Plan plan) {}
    public record Author(long id, String name, String email, String homeCity, long titleCount) {}
    public record AuthorInput(
            @NotBlank @Size(max = 100) String name,
            @NotBlank @Email @Size(max = 160) String email,
            @NotBlank @Size(max = 100) String homeCity
    ) {}

    public record Totals(long titles, long authors, long imprints, long plans) {}
    public record StageCount(Status status, long titleCount) {}
    public record ImprintSummary(long id, String name, String focus, long titleCount, long plannedCopies) {}
    public record Release(long bookId, String title, String imprint, Status status,
                          LocalDate proofDue, LocalDate releaseDate, int printRun, Format format) {}
    public record Overview(Totals totals, List<StageCount> stages,
                           List<ImprintSummary> imprints, List<Release> upcoming) {}
    public record ApiError(String message) {}
}
