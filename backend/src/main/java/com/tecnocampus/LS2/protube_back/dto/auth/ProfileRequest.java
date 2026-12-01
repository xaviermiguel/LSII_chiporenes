package com.tecnocampus.LS2.protube_back.dto.auth;

import com.fasterxml.jackson.annotation.JsonSetter;
import com.fasterxml.jackson.databind.JsonNode;

public record ProfileRequest(String displayName, String description, String username, String personName,
                             String birthDate) {
    @JsonSetter("email")
    public void rejectEmail(JsonNode email) {
        throw new IllegalArgumentException("Profile email is read-only");
    }
}
