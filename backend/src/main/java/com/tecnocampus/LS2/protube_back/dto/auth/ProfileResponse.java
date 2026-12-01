package com.tecnocampus.LS2.protube_back.dto.auth;

import com.fasterxml.jackson.annotation.JsonFormat;

import java.time.LocalDate;

public record ProfileResponse(Long id, String displayName, String email, String description,
                              String username, String personName,
                              @JsonFormat(shape = JsonFormat.Shape.STRING) LocalDate birthDate, Integer age) {}
