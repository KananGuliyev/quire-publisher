package edu.course.quire;

import static edu.course.quire.ApiModels.*;

import java.net.URI;
import java.time.LocalDate;
import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class PublishingController {
    private final PublishingService service;

    public PublishingController(PublishingService service) {
        this.service = service;
    }

    @GetMapping("/overview")
    public Overview overview() {
        return service.overview();
    }

    @GetMapping("/lookups")
    public Lookups lookups() {
        return service.lookups();
    }

    @GetMapping("/books")
    public BookPage books(@RequestParam(defaultValue = "") @Size(max = 150) String q,
                          @RequestParam(required = false) Status status,
                          @RequestParam(required = false) @Positive Long imprintId,
                          @RequestParam(defaultValue = "1") @Min(1) @Max(10000) int page,
                          @RequestParam(defaultValue = "8") @Min(1) @Max(50) int size) {
        return service.books(q, status, imprintId, page, size);
    }

    @GetMapping("/books/{id}")
    public BookDetail book(@PathVariable @Positive long id) {
        return service.book(id);
    }

    @PostMapping("/books")
    public ResponseEntity<BookDetail> createBook(@RequestBody @Valid BookInput input) {
        var book = service.createBook(input);
        return ResponseEntity.created(URI.create("/api/books/" + book.book().id())).body(book);
    }

    @PutMapping("/books/{id}")
    public BookDetail updateBook(@PathVariable @Positive long id, @RequestBody @Valid BookInput input) {
        return service.updateBook(id, input);
    }

    @DeleteMapping("/books/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteBook(@PathVariable @Positive long id) {
        service.deleteBook(id);
    }

    @GetMapping("/authors")
    public List<Author> authors(@RequestParam(defaultValue = "") @Size(max = 150) String q) {
        return service.authors(q);
    }

    @PostMapping("/authors")
    @ResponseStatus(HttpStatus.CREATED)
    public Author createAuthor(@RequestBody @Valid AuthorInput input) {
        return service.createAuthor(input);
    }

    @GetMapping("/releases")
    public List<Release> releases(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return service.releases(from, to);
    }
}
