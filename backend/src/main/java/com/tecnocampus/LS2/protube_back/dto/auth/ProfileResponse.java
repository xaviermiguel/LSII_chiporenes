package com.tecnocampus.LS2.protube_back.dto.auth;

import com.fasterxml.jackson.annotation.JsonFormat;

import java.time.Instant;

public record ProfileResponse(Long id, String displayName, String email, String description,
                              @JsonFormat(shape = JsonFormat.Shape.STRING) Instant createdAt) {}
