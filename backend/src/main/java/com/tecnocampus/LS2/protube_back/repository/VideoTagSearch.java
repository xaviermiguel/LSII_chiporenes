package com.tecnocampus.LS2.protube_back.repository;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.hibernate.boot.model.FunctionContributions;
import org.hibernate.boot.model.FunctionContributor;
import org.hibernate.dialect.PostgreSQLDialect;
import org.hibernate.type.StandardBasicTypes;

import java.io.IOException;
import java.util.Locale;

public class VideoTagSearch implements FunctionContributor {
    private static final ObjectMapper JSON = new ObjectMapper();

    @Override
    public void contributeFunctions(FunctionContributions contributions) {
        String sql = "video_tags_contain(?1, ?2)";
        if (contributions.getDialect() instanceof PostgreSQLDialect) {
            sql = """
                    exists (
                        select 1
                        from jsonb_array_elements(
                            case when jsonb_typeof(?1 -> 'tags') = 'array'
                                 then ?1 -> 'tags' else '[]'::jsonb end
                        ) as tag(value)
                        where jsonb_typeof(tag.value) = 'string'
                          and strpos(lower(tag.value #>> '{}'), ?2) > 0
                    )
                    """;
        }
        var resultType = contributions.getTypeConfiguration().getBasicTypeRegistry()
                .resolve(StandardBasicTypes.BOOLEAN);
        contributions.getFunctionRegistry().registerPattern("video_tags_contain", sql, resultType);
    }

    // Evaluate JSON inside H2 so pagination and ordering use the same filter as PostgreSQL.
    public static boolean h2Contains(byte[] metadata, String phrase) throws IOException {
        var tags = JSON.readTree(metadata).path("tags");
        if (!tags.isArray()) return false;
        for (var tag : tags) {
            if (tag.isTextual() && tag.textValue().toLowerCase(Locale.ROOT).contains(phrase)) return true;
        }
        return false;
    }
}
