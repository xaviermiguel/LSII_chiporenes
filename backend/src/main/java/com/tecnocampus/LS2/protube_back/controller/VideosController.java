package com.tecnocampus.LS2.protube_back.controller;

import com.tecnocampus.LS2.protube_back.dto.video.*;
import com.tecnocampus.LS2.protube_back.services.VideoService;
import com.tecnocampus.LS2.protube_back.services.VideoUploadService;
import com.tecnocampus.LS2.protube_back.services.exceptions.*;
import com.tecnocampus.LS2.protube_back.dto.ApiError;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import com.tecnocampus.LS2.protube_back.services.CommentService;

import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

import java.net.URI;
import java.util.Arrays;

@RestController
@RequestMapping("/api/videos")
public class VideosController {

    private final VideoService videoService;
    private final VideoUploadService videoUploadService;
    private final CommentService commentService;

    public VideosController(
            VideoService videoService,
            VideoUploadService videoUploadService,
            CommentService commentService) {
        this.videoService = videoService;
        this.videoUploadService = videoUploadService;
        this.commentService = commentService;
    }

    @GetMapping("")
    public ResponseEntity<?> getVideos(@RequestParam(defaultValue = "0") int page,
                                       @RequestParam(defaultValue = "12") int size) {
        if (page < 0 || size < 1 || size == Integer.MAX_VALUE) {
            return invalidPagination();
        }
        return ResponseEntity.ok(videoService.getVideos(page, size));
    }

    @GetMapping("/search")
    public ResponseEntity<?> searchVideos(@RequestParam(defaultValue = "") String q,
                                          @RequestParam(defaultValue = "0") int page,
                                          @RequestParam(defaultValue = "12") int size) {
        if (page < 0 || size < 1 || size > 50) {
            return ResponseEntity.badRequest().body(new ApiError("INVALID_PAGINATION",
                    "page must be a nonnegative integer and size an integer between 1 and 50."));
        }
        return ResponseEntity.ok(videoService.searchVideos(q, page, size));
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ApiError> invalidPaginationType(MethodArgumentTypeMismatchException exception) {
        if (!"page".equals(exception.getName()) && !"size".equals(exception.getName())) {
            throw exception;
        }
        return invalidPagination();
    }
    private ResponseEntity<ApiError> invalidPagination() {
        return ResponseEntity.badRequest().body(new ApiError("INVALID_PAGINATION",
                "page must be a nonnegative integer and size a positive integer below 2147483647."));
    }
    @GetMapping("/{id}")
    public ResponseEntity<VideoDetailResponse> getVideoId(@PathVariable Long id) {
        return ResponseEntity.ok(videoService.getVideoById(id));
    }
    @GetMapping("/categories")
    public ResponseEntity<java.util.List<CategoryResponse>> getCategories() {
        return ResponseEntity.ok(videoService.getCategories());
    }
    @ExceptionHandler(VideoNotFoundException.class)
    public ResponseEntity<ApiError> videoNotFound(VideoNotFoundException exception) {
        return ResponseEntity.status(404).body(new ApiError("VIDEO_NOT_FOUND", exception.getMessage()));
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<VideoUploadResponse> uploadVideo(
            @AuthenticationPrincipal Long ownerId,
            @ModelAttribute VideoUploadRequest request,
            HttpServletRequest multipart
    ) {
        // Preserve one tag per multipart field, including tags containing commas.
        String[] tags = multipart.getParameterValues("tags");
        var response = videoUploadService.uploadVideo(
                ownerId,
                request.title(),
                request.description(),
                tags == null ? null : Arrays.asList(tags),
                request.video(),
                request.thumbnail()
        );
        return ResponseEntity.created(URI.create("/api/videos/" + response.id())).body(response);
    }
    @ExceptionHandler(VideoUploadException.class)
    public ResponseEntity<ApiError> invalidVideoUpload(
            VideoUploadException exception
    ) {
        return ResponseEntity.badRequest().body(
                new ApiError("INVALID_VIDEO_UPLOAD", exception.getMessage())
        );
    }
    @GetMapping("/me")
    public ResponseEntity<VideoPage> getMyVideos(
            @AuthenticationPrincipal Long ownerId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "12") int size
    ) {
        if (page < 0 || size < 1 || size == Integer.MAX_VALUE) {
            return ResponseEntity.badRequest().build();
        }

        return ResponseEntity.ok(
                videoService.getMyVideos(ownerId, page, size)
        );
    }
    @GetMapping("/{id}/edit")
    public VideoUploadResponse getOwnVideoForEdit(@PathVariable Long id, @AuthenticationPrincipal Long ownerId) {
        return videoService.getOwnVideoForEdit(id, ownerId);
    }

    @PatchMapping(
            value = "/{id}",
            consumes = MediaType.APPLICATION_JSON_VALUE
    )
    public ResponseEntity<VideoDetailResponse> updateVideo(
            @PathVariable Long id,
            @AuthenticationPrincipal Long ownerId,
            @RequestBody VideoUpdateRequest request
    ) {
        return ResponseEntity.ok(
                videoService.updateVideo(id, ownerId, request)
        );
    }
    @ExceptionHandler(VideoUpdateException.class)
    public ResponseEntity<ApiError> invalidVideoUpdate(
            VideoUpdateException exception
    ) {
        return ResponseEntity.badRequest().body(
                new ApiError("INVALID_VIDEO_UPDATE", exception.getMessage())
        );
    }

    @ExceptionHandler(org.springframework.http.converter.HttpMessageNotReadableException.class)
    public ResponseEntity<ApiError> invalidRequest() {
        return ResponseEntity.badRequest().body(new ApiError("INVALID_REQUEST",
                "La solicitud contiene campos con un formato incorrecto."));
    }

    @ExceptionHandler(VideoAccessDeniedException.class)
    public ResponseEntity<ApiError> videoAccessDenied(
            VideoAccessDeniedException exception
    ) {
        return ResponseEntity.status(403).body(
                new ApiError("VIDEO_ACCESS_DENIED", exception.getMessage())
        );
    }
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteVideo(
            @PathVariable Long id,
            @AuthenticationPrincipal Long ownerId
    ) {
        videoService.deleteVideo(id, ownerId);
        return ResponseEntity.noContent().build();
    }
    //Publicar comentarios
    @PostMapping (path ="/{id}/comments", consumes =
    MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity <CommentResponse> publishComment (
            @PathVariable ("id") Long videoId,
            @AuthenticationPrincipal Long authorId,
            @RequestBody PublishCommentRequest request
    ){
        var comment = commentService.publishComment(videoId,authorId,request.text());
        return ResponseEntity.status(HttpStatus.CREATED).body(comment);
    }
    @PostMapping(path = "/{videoId}/comments/{commentId}/replies", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<CommentResponse> publishReply(
            @PathVariable Long videoId,
            @PathVariable Long commentId,
            @AuthenticationPrincipal Long authorId,
            @RequestBody PublishCommentRequest request
    ) {
        var reply = commentService.publishReply(videoId, commentId, authorId, request.text());
        return ResponseEntity.status(HttpStatus.CREATED).body(reply);
    }

    private static final String COMMENT_LIKES = "/{videoId}/comments/{commentId}/likes";

    @GetMapping(COMMENT_LIKES)
    public CommentLikesResponse getCommentLikes(@PathVariable Long videoId, @PathVariable Long commentId,
                                                @AuthenticationPrincipal Long userId) {
        return commentService.getLikes(videoId, commentId, userId);
    }

    @PutMapping(COMMENT_LIKES)
    public CommentLikesResponse likeComment(@PathVariable Long videoId, @PathVariable Long commentId,
                                             @AuthenticationPrincipal Long userId) {
        return commentService.setLike(videoId, commentId, userId, true);
    }

    @DeleteMapping(COMMENT_LIKES)
    public CommentLikesResponse unlikeComment(@PathVariable Long videoId, @PathVariable Long commentId,
                                               @AuthenticationPrincipal Long userId) {
        return commentService.setLike(videoId, commentId, userId, false);
    }

    @ExceptionHandler(CommentNotFoundException.class)
    public ResponseEntity<ApiError> commentNotFound(CommentNotFoundException exception) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(new ApiError("COMMENT_NOT_FOUND", exception.getMessage()));
    }

    @ExceptionHandler (InvalidCommentException.class)
    public ResponseEntity<ApiError> invalidComment(InvalidCommentException exception) {
        return ResponseEntity.badRequest().body(
                new ApiError("INVALID_COMMENT",exception.getMessage()));
    }

    @ExceptionHandler(AuthenticationRequiredException.class)
    public ResponseEntity<ApiError> authenticationRequired() {
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                .body(new ApiError(
                        "AUTHENTICATION_REQUIRED",
                        "Debes iniciar sesión para realizar esta operación."
                ));
    }

}
