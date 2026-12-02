package com.tecnocampus.LS2.protube_back.services;

import com.tecnocampus.LS2.protube_back.dto.auth.AuthUserResponse;
import com.tecnocampus.LS2.protube_back.dto.auth.ProfileRequest;
import com.tecnocampus.LS2.protube_back.dto.auth.ProfileResponse;
import com.tecnocampus.LS2.protube_back.dto.auth.PasswordRequest;
import com.tecnocampus.LS2.protube_back.dto.auth.LoginRequest;
import com.tecnocampus.LS2.protube_back.dto.auth.RegisterRequest;
import com.tecnocampus.LS2.protube_back.model.User;
import com.tecnocampus.LS2.protube_back.repository.UserRepository;
import com.tecnocampus.LS2.protube_back.services.exceptions.AuthValidationException;
import com.tecnocampus.LS2.protube_back.services.exceptions.AuthenticationRequiredException;
import com.tecnocampus.LS2.protube_back.services.exceptions.DuplicateEmailException;
import com.tecnocampus.LS2.protube_back.services.exceptions.DuplicateUsernameException;
import com.tecnocampus.LS2.protube_back.services.exceptions.InvalidCredentialsException;
import org.hibernate.exception.ConstraintViolationException;
import org.postgresql.util.PSQLException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.Period;
import java.time.format.DateTimeParseException;
import java.util.Locale;
import java.util.UUID;
import java.util.regex.Pattern;

@Service
public class AuthService {
    private static final Pattern USERNAME = Pattern.compile("[a-zA-Z0-9_]{3,30}");
    // Dot-separated local parts and domain labels exclude whitespace and malformed addresses.
    private static final Pattern EMAIL = Pattern.compile(
            "[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@"
                    + "[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?"
                    + "(?:\\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+");

    private final UserRepository users;
    private final PasswordEncoder passwords;
    private final String dummyHash;

    public AuthService(UserRepository users, PasswordEncoder passwords) {
        this.users = users;
        this.passwords = passwords;
        this.dummyHash = passwords.encode(UUID.randomUUID().toString());
    }

    @Transactional
    public AuthUserResponse register(RegisterRequest request) {
        if (request == null || blank(request.displayName()) || blank(request.email())
                || blank(request.password()) || blank(request.confirmPassword())) {
            throw new AuthValidationException(AuthValidationException.Reason.MISSING_FIELDS);
        }
        String name = request.displayName().strip();
        String email = normalizeEmail(request.email());
        if (name.codePointCount(0, name.length()) > 30) {
            throw new AuthValidationException(AuthValidationException.Reason.DISPLAY_NAME);
        }
        validateEmail(email);
        validatePassword(request.password());
        if (!request.password().equals(request.confirmPassword())) {
            throw new AuthValidationException(AuthValidationException.Reason.PASSWORD_CONFIRMATION);
        }
        if (users.findByEmailIgnoreCase(email).isPresent()) {
            throw new DuplicateEmailException();
        }
        User user = new User();
        user.setDisplayName(name);
        user.setEmail(email);
        user.setPasswordHash(passwords.encode(request.password()));
        try {
            return response(users.saveAndFlush(user));
        } catch (DataIntegrityViolationException exception) {
            if (isDuplicateEmail(exception)) {
                throw new DuplicateEmailException();
            }
            throw exception;
        }
    }

    @Transactional(readOnly = true)
    public AuthUserResponse login(LoginRequest request) {
        if (request == null || blank(request.email()) || blank(request.password())) {
            throw new AuthValidationException(AuthValidationException.Reason.MISSING_FIELDS);
        }
        User user = users.findByEmailIgnoreCase(normalizeEmail(request.email())).orElse(null);
        // Missing accounts also perform a password comparison to reduce account-enumeration timing differences.
        boolean validCandidate = request.password().length() <= 72
                && request.password().chars().allMatch(character -> character >= 0x20 && character <= 0x7e);
        boolean matches;
        try {
            matches = passwords.matches(validCandidate ? request.password() : "invalid login candidate",
                    user == null || !validCandidate ? dummyHash : user.getPasswordHash());
        } catch (IllegalArgumentException exception) {
            // BCrypt implementations may reject candidates over their byte limit.
            matches = false;
        }
        if (user == null || !validCandidate || !matches || !user.isEnabled()) {
            throw new InvalidCredentialsException();
        }
        return response(user);
    }

    @Transactional(readOnly = true)
    public AuthUserResponse current(Long id) {
        if (id == null) {
            throw new AuthenticationRequiredException();
        }
        return users.findById(id).filter(User::isEnabled).map(AuthService::response)
                .orElseThrow(AuthenticationRequiredException::new);
    }
    @Transactional(readOnly = true)
    public ProfileResponse profile(Long id) {
        return profileResponse(requireUser(id));
    }

    @Transactional
    public ProfileResponse updateProfile(Long id, ProfileRequest request) {
        User user = requireUser(id);

        if (request == null || request.description() == null) {
            throw new AuthValidationException(AuthValidationException.Reason.MISSING_FIELDS);
        }

        if (request.displayName() != null) {
            String name = request.displayName().strip();
            if (name.isEmpty() || name.codePointCount(0, name.length()) > 30) {
                throw new AuthValidationException(AuthValidationException.Reason.DISPLAY_NAME);
            }
            user.setDisplayName(name);
        }

        if (request.description().length() > 2000) {
            throw new AuthValidationException(AuthValidationException.Reason.DESCRIPTION);
        }

        if (request.username() != null) {
            String username = request.username();
            if (!USERNAME.matcher(username).matches()) {
                throw new AuthValidationException(AuthValidationException.Reason.USERNAME);
            }
            username = username.toLowerCase(Locale.ROOT);
            if (users.existsByUsernameAndIdNot(username, id)) {
                throw new DuplicateUsernameException();
            }
            user.setUsername(username);
        }
        if (request.personName() != null) {
            String personName = request.personName().strip();
            if (personName.length() > 100) {
                throw new AuthValidationException(AuthValidationException.Reason.PERSON_NAME);
            }
            user.setPersonName(personName.isEmpty() ? null : personName);
        }
        if (request.birthDate() != null) {
            user.setBirthDate(parseBirthDate(request.birthDate()));
        }
        user.setDescription(request.description().strip());
        try {
            return profileResponse(users.saveAndFlush(user));
        } catch (DataIntegrityViolationException exception) {
            if (violatesUniqueConstraint(exception, "users_username_unique")) {
                throw new DuplicateUsernameException();
            }
            throw exception;
        }
    }

    private static LocalDate parseBirthDate(String value) {
        if (value.isEmpty()) return null;
        try {
            LocalDate date = LocalDate.parse(value);
            if (date.getYear() > 0 && !date.isAfter(LocalDate.now())) return date;
        } catch (DateTimeParseException ignored) {
            // Use the same validation response for malformed dates.
        }
        throw new AuthValidationException(AuthValidationException.Reason.BIRTH_DATE);
    }
    @Transactional
    public void changePassword(Long id, PasswordRequest request) {
        User user = requireUser(id);
        if (request == null || blank(request.currentPassword()) || blank(request.newPassword()) || blank(request.confirmPassword())) {
            throw new AuthValidationException(AuthValidationException.Reason.MISSING_FIELDS);
        }
        boolean validCurrent = request.currentPassword().length() <= 72
                && request.currentPassword().chars().allMatch(c -> c >= 0x20 && c <= 0x7e);
        if (!validCurrent || !passwords.matches(request.currentPassword(), user.getPasswordHash())) {
            throw new AuthValidationException(AuthValidationException.Reason.CURRENT_PASSWORD);
        }
        validatePassword(request.newPassword());
        if (!request.newPassword().equals(request.confirmPassword())) {
            throw new AuthValidationException(AuthValidationException.Reason.PASSWORD_CONFIRMATION);
        }
        user.setPasswordHash(passwords.encode(request.newPassword()));
        users.saveAndFlush(user);
    }

    private User requireUser(Long id) {
        if (id == null) throw new AuthenticationRequiredException();
        return users.findById(id).filter(User::isEnabled).orElseThrow(AuthenticationRequiredException::new);
    }

    private static ProfileResponse profileResponse(User user) {
        LocalDate birthDate = user.getBirthDate();
        Integer age = birthDate == null ? null : Period.between(birthDate, LocalDate.now()).getYears();
        return new ProfileResponse(user.getId(), user.publicName(), user.getEmail(), user.getDescription(),
                user.getUsername(), user.getPersonName(), birthDate, age);
    }

    private static boolean blank(String value) {
        return value == null || value.isBlank();
    }

    private static String normalizeEmail(String email) {
        return email.strip().toLowerCase(Locale.ROOT);
    }

    private static void validateEmail(String email) {
        if (email.length() > 254 || !EMAIL.matcher(email).matches()) {
            throw new AuthValidationException(AuthValidationException.Reason.EMAIL);
        }
    }

    private static void validatePassword(String password) {
        if (password.length() < 8 || password.length() > 72
                || password.charAt(0) == ' ' || password.charAt(password.length() - 1) == ' '
                || password.chars().anyMatch(character -> character < 0x20 || character > 0x7e)) {
            throw new AuthValidationException(AuthValidationException.Reason.PASSWORD);
        }
    }

    private static AuthUserResponse response(User user) {
        return new AuthUserResponse(user.getId(), user.publicName(), user.getEmail());
    }

    private static boolean isDuplicateEmail(Throwable exception) {
        return violatesUniqueConstraint(exception, "users_email_unique");
    }

    private static boolean violatesUniqueConstraint(Throwable exception, String constraint) {
        for (Throwable cause = exception; cause != null; cause = cause.getCause()) {
            if (cause instanceof ConstraintViolationException violation
                    && "23505".equals(violation.getSQLState())
                    && violation.getConstraintName() != null
                    && (constraint.equals(violation.getConstraintName())
                    || violation.getConstraintName().toLowerCase(Locale.ROOT).startsWith("public." + constraint + "_index_"))) {
                return true;
            }
            if (cause instanceof PSQLException postgres && "23505".equals(postgres.getSQLState())
                    && postgres.getServerErrorMessage() != null
                    && constraint.equals(postgres.getServerErrorMessage().getConstraint())) {
                return true;
            }
        }
        return false;
    }
}
