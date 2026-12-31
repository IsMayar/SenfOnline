package com.senfonline.catalog.internal.taxonomy;

import com.senfonline.identity.AccountSessionAccess;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

@Service
@ConditionalOnExpression("${senfonline.sessions.enabled:false} && ${senfonline.catalog.enabled:false}")
class CatalogTaxonomyService {
    private static final Set<String> LOCALES = Set.of("en", "fa-AF", "ps-AF", "ar");
    private final JdbcTemplate jdbc;
    private final TransactionTemplate tx;
    private final AccountSessionAccess identity;

    CatalogTaxonomyService(JdbcTemplate jdbc, TransactionTemplate tx, AccountSessionAccess identity) {
        this.jdbc = jdbc;
        this.tx = tx;
        this.identity = identity;
    }

    Page categories(UUID user, UUID session, String locale, int limit, int offset) {
        validate(locale, limit, offset);
        return tx.execute(status -> {
            authorize(user, session);
            List<Entry> rows = jdbc.query("""
                    SELECT c.code, COALESCE(translated.name, english.name, c.code)
                    FROM education_categories c
                    LEFT JOIN education_category_translations translated ON translated.category_code=c.code AND translated.locale=?
                    LEFT JOIN education_category_translations english ON english.category_code=c.code AND english.locale='en'
                    WHERE c.active ORDER BY c.display_order,c.code LIMIT ? OFFSET ?
                    """, (rs,row) -> new Entry(rs.getString(1),rs.getString(2)), locale,limit+1,offset);
            return page(rows, limit, offset);
        });
    }

    Page subjects(UUID user, UUID session, String category, String locale, int limit, int offset) {
        validate(locale, limit, offset);
        if (!category.matches("[a-z0-9]+(-[a-z0-9]+)*") || category.length()>64)
            throw failure(HttpStatus.BAD_REQUEST,"INVALID_CATALOG_REQUEST");
        return tx.execute(status -> {
            authorize(user, session);
            if (!Boolean.TRUE.equals(jdbc.queryForObject(
                    "SELECT EXISTS(SELECT 1 FROM education_categories WHERE code=? AND active)",Boolean.class,category)))
                throw failure(HttpStatus.NOT_FOUND,"CATEGORY_NOT_FOUND");
            List<Entry> rows = jdbc.query("""
                    SELECT s.code, COALESCE(translated.name, english.name, s.code)
                    FROM education_subjects s JOIN education_categories c ON c.code=s.category_code AND c.active
                    LEFT JOIN education_subject_translations translated ON translated.category_code=s.category_code AND translated.subject_code=s.code AND translated.locale=?
                    LEFT JOIN education_subject_translations english ON english.category_code=s.category_code AND english.subject_code=s.code AND english.locale='en'
                    WHERE s.category_code=? AND s.active ORDER BY s.display_order,s.code LIMIT ? OFFSET ?
                    """,(rs,row) -> new Entry(rs.getString(1),rs.getString(2)),locale,category,limit+1,offset);
            return page(rows, limit, offset);
        });
    }

    private void authorize(UUID user, UUID session) {
        var account = identity.lockActiveAccount(user,session);
        if (account == null) throw failure(HttpStatus.UNAUTHORIZED,"INVALID_SESSION");
        if (!account.syntheticAccount()) throw failure(HttpStatus.FORBIDDEN,"SYNTHETIC_ONLY");
    }

    private static void validate(String locale, int limit, int offset) {
        if (!LOCALES.contains(locale) || limit<1 || limit>100 || offset<0 || offset>10000)
            throw failure(HttpStatus.BAD_REQUEST,"INVALID_CATALOG_REQUEST");
    }

    private static Page page(List<Entry> rows,int limit,int offset) {
        return new Page(List.copyOf(rows.subList(0,Math.min(limit,rows.size()))),
                rows.size()>limit && offset+limit<=10000 ? offset+limit : null);
    }

    record Entry(String code,String name) {}
    record Page(List<Entry> items,Integer nextOffset) {}
    static class CatalogFailure extends RuntimeException {
        final HttpStatus status;
        final String code;
        CatalogFailure(HttpStatus status,String code) { this.status=status;this.code=code; }
    }
    private static CatalogFailure failure(HttpStatus status,String code) { return new CatalogFailure(status,code); }
}
