package com.robsonkades.admin.catalogo.application.video.media.update;

import com.robsonkades.admin.catalogo.application.UseCaseTest;
import com.robsonkades.admin.catalogo.domain.Fixture;
import com.robsonkades.admin.catalogo.domain.video.AudioVideoMedia;
import com.robsonkades.admin.catalogo.domain.video.MediaStatus;
import com.robsonkades.admin.catalogo.domain.video.Video;
import com.robsonkades.admin.catalogo.domain.video.VideoGateway;
import com.robsonkades.admin.catalogo.domain.video.VideoMediaCreated;
import com.robsonkades.admin.catalogo.domain.video.VideoMediaType;
import org.junit.jupiter.api.Assertions;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;

import java.util.List;
import java.util.Optional;

import static org.mockito.AdditionalAnswers.returnsFirstArg;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

public class UpdateMediaStatusUseCaseTest extends UseCaseTest {

    @InjectMocks
    private DefaultUpdateMediaStatusUseCase useCase;

    @Mock
    private VideoGateway videoGateway;

    @Override
    protected List<Object> getMocks() {
        return List.of(videoGateway);
    }

    @Test
    @DisplayName("A matching PENDING command calls the gateway without changing the media")
    public void givenPendingStatusForMatchingResource_whenCallsUpdateMediaStatus_shouldPersistWithoutTransition() {
        final var media = Fixture.Videos.audioVideo(VideoMediaType.VIDEO);
        final var video = Fixture.Videos.systemDesign().updateVideoMedia(media);
        final var updatedAt = video.getUpdatedAt();
        when(videoGateway.findById(video.getId())).thenReturn(Optional.of(video));

        useCase.execute(UpdateMediaStatusCommand.with(
                MediaStatus.PENDING, video.getId().getValue(), media.id(), null, null
        ));

        Assertions.assertSame(media, video.getVideo().orElseThrow());
        Assertions.assertEquals(updatedAt, video.getUpdatedAt());
        verify(videoGateway).update(same(video));
    }

    @Test
    @DisplayName("A matching ERROR command calls the gateway without changing the media")
    public void givenMatchingMediaId_whenStatusIsError_shouldUpdateWithoutTransition() {
        final var media = AudioVideoMedia.with("media-1", "abc", "video.mp4", "/raw", "", MediaStatus.PENDING);
        final var video = Fixture.Videos.systemDesign().updateVideoMedia(media);
        final var updatedAt = video.getUpdatedAt();
        final var events = List.copyOf(video.getDomainEvents());
        when(videoGateway.findById(video.getId())).thenReturn(Optional.of(video));

        useCase.execute(UpdateMediaStatusCommand.with(
                MediaStatus.ERROR, video.getId().getValue(), media.id(), null, null
        ));

        verify(videoGateway).update(same(video));
        Assertions.assertSame(media, video.getVideo().orElseThrow());
        Assertions.assertEquals(updatedAt, video.getUpdatedAt());
        Assertions.assertEquals(events, video.getDomainEvents());
    }

    @Test
    @DisplayName("The event's video ID cannot identify a different media ID in an ERROR command")
    public void givenVideoIdAsResourceId_whenStatusIsError_shouldSkipUpdate() {
        final var media = AudioVideoMedia.with("media-1", "abc", "video.mp4", "/raw", "", MediaStatus.PENDING);
        final var video = Fixture.Videos.systemDesign().updateVideoMedia(media);
        final var event = Assertions.assertInstanceOf(VideoMediaCreated.class, video.getDomainEvents().get(0));
        Assertions.assertEquals(video.getId().getValue(), event.resourceId());
        Assertions.assertNotEquals(media.id(), event.resourceId());
        when(videoGateway.findById(video.getId())).thenReturn(Optional.of(video));

        useCase.execute(UpdateMediaStatusCommand.with(
                MediaStatus.ERROR, video.getId().getValue(), event.resourceId(), null, null
        ));

        verify(videoGateway, never()).update(any());
        Assertions.assertSame(media, video.getVideo().orElseThrow());
    }

    @Test
    @DisplayName("Completes matching video media with its encoded location")
    public void givenCommandForVideo_whenIsValid_shouldUpdateStatusAndEncodedLocation() {
        // given
        final var expectedStatus = MediaStatus.COMPLETED;
        final var expectedFolder = "encoded_media";
        final var expectedFilename = "filename.mp4";
        final var expectedType = VideoMediaType.VIDEO;
        final var expectedMedia = Fixture.Videos.audioVideo(expectedType);

        final var aVideo = Fixture.Videos.systemDesign()
                .updateVideoMedia(expectedMedia);

        final var expectedId = aVideo.getId();

        when(videoGateway.findById(any()))
                .thenReturn(Optional.of(aVideo));

        when(videoGateway.update(any()))
                .thenAnswer(returnsFirstArg());

        final var aCmd = UpdateMediaStatusCommand.with(
                expectedStatus,
                expectedId.getValue(),
                expectedMedia.id(),
                expectedFolder,
                expectedFilename
        );

        // when
        this.useCase.execute(aCmd);

        // then
        verify(videoGateway, times(1)).findById(eq(expectedId));

        final var captor = ArgumentCaptor.forClass(Video.class);

        verify(videoGateway, times(1)).update(captor.capture());

        final var actualVideo = captor.getValue();

        Assertions.assertTrue(actualVideo.getTrailer().isEmpty());

        final var actualVideoMedia = actualVideo.getVideo().get();

        Assertions.assertEquals(expectedMedia.id(), actualVideoMedia.id());
        Assertions.assertEquals(expectedMedia.rawLocation(), actualVideoMedia.rawLocation());
        Assertions.assertEquals(expectedMedia.checksum(), actualVideoMedia.checksum());
        Assertions.assertEquals(expectedStatus, actualVideoMedia.status());
        Assertions.assertEquals(expectedFolder.concat("/").concat(expectedFilename), actualVideoMedia.encodedLocation());
    }

    @Test
    @DisplayName("Marks matching video media as processing")
    public void givenCommandForVideo_whenIsValidForProcessing_shouldUpdateStatusAndEncodedLocation() {
        // given
        final var expectedStatus = MediaStatus.PROCESSING;
        final String expectedFolder = null;
        final String expectedFilename = null;
        final var expectedType = VideoMediaType.VIDEO;
        final var expectedMedia = Fixture.Videos.audioVideo(expectedType);

        final var aVideo = Fixture.Videos.systemDesign()
                .updateVideoMedia(expectedMedia);

        final var expectedId = aVideo.getId();

        when(videoGateway.findById(any()))
                .thenReturn(Optional.of(aVideo));

        when(videoGateway.update(any()))
                .thenAnswer(returnsFirstArg());

        final var aCmd = UpdateMediaStatusCommand.with(
                expectedStatus,
                expectedId.getValue(),
                expectedMedia.id(),
                expectedFolder,
                expectedFilename
        );

        // when
        this.useCase.execute(aCmd);

        // then
        verify(videoGateway, times(1)).findById(eq(expectedId));

        final var captor = ArgumentCaptor.forClass(Video.class);

        verify(videoGateway, times(1)).update(captor.capture());

        final var actualVideo = captor.getValue();

        Assertions.assertTrue(actualVideo.getTrailer().isEmpty());

        final var actualVideoMedia = actualVideo.getVideo().get();

        Assertions.assertEquals(expectedMedia.id(), actualVideoMedia.id());
        Assertions.assertEquals(expectedMedia.rawLocation(), actualVideoMedia.rawLocation());
        Assertions.assertEquals(expectedMedia.checksum(), actualVideoMedia.checksum());
        Assertions.assertEquals(expectedStatus, actualVideoMedia.status());
        Assertions.assertTrue(actualVideoMedia.encodedLocation().isBlank());
    }

    @Test
    @DisplayName("Completes matching trailer media with its encoded location")
    public void givenCommandForTrailer_whenIsValid_shouldUpdateStatusAndEncodedLocation() {
        // given
        final var expectedStatus = MediaStatus.COMPLETED;
        final var expectedFolder = "encoded_media";
        final var expectedFilename = "filename.mp4";
        final var expectedType = VideoMediaType.TRAILER;
        final var expectedMedia = Fixture.Videos.audioVideo(expectedType);

        final var aVideo = Fixture.Videos.systemDesign()
                .updateTrailerMedia(expectedMedia);

        final var expectedId = aVideo.getId();

        when(videoGateway.findById(any()))
                .thenReturn(Optional.of(aVideo));

        when(videoGateway.update(any()))
                .thenAnswer(returnsFirstArg());

        final var aCmd = UpdateMediaStatusCommand.with(
                expectedStatus,
                expectedId.getValue(),
                expectedMedia.id(),
                expectedFolder,
                expectedFilename
        );

        // when
        this.useCase.execute(aCmd);

        // then
        verify(videoGateway, times(1)).findById(eq(expectedId));

        final var captor = ArgumentCaptor.forClass(Video.class);

        verify(videoGateway, times(1)).update(captor.capture());

        final var actualVideo = captor.getValue();

        Assertions.assertTrue(actualVideo.getVideo().isEmpty());

        final var actualVideoMedia = actualVideo.getTrailer().get();

        Assertions.assertEquals(expectedMedia.id(), actualVideoMedia.id());
        Assertions.assertEquals(expectedMedia.rawLocation(), actualVideoMedia.rawLocation());
        Assertions.assertEquals(expectedMedia.checksum(), actualVideoMedia.checksum());
        Assertions.assertEquals(expectedStatus, actualVideoMedia.status());
        Assertions.assertEquals(expectedFolder.concat("/").concat(expectedFilename), actualVideoMedia.encodedLocation());
    }

    @Test
    @DisplayName("Marks matching trailer media as processing")
    public void givenCommandForTrailer_whenIsValidForProcessing_shouldUpdateStatusAndEncodedLocation() {
        // given
        final var expectedStatus = MediaStatus.PROCESSING;
        final String expectedFolder = null;
        final String expectedFilename = null;
        final var expectedType = VideoMediaType.TRAILER;
        final var expectedMedia = Fixture.Videos.audioVideo(expectedType);

        final var aVideo = Fixture.Videos.systemDesign()
                .updateTrailerMedia(expectedMedia);

        final var expectedId = aVideo.getId();

        when(videoGateway.findById(any()))
                .thenReturn(Optional.of(aVideo));

        when(videoGateway.update(any()))
                .thenAnswer(returnsFirstArg());

        final var aCmd = UpdateMediaStatusCommand.with(
                expectedStatus,
                expectedId.getValue(),
                expectedMedia.id(),
                expectedFolder,
                expectedFilename
        );

        // when
        this.useCase.execute(aCmd);

        // then
        verify(videoGateway, times(1)).findById(eq(expectedId));

        final var captor = ArgumentCaptor.forClass(Video.class);

        verify(videoGateway, times(1)).update(captor.capture());

        final var actualVideo = captor.getValue();

        Assertions.assertTrue(actualVideo.getVideo().isEmpty());

        final var actualVideoMedia = actualVideo.getTrailer().get();

        Assertions.assertEquals(expectedMedia.id(), actualVideoMedia.id());
        Assertions.assertEquals(expectedMedia.rawLocation(), actualVideoMedia.rawLocation());
        Assertions.assertEquals(expectedMedia.checksum(), actualVideoMedia.checksum());
        Assertions.assertEquals(expectedStatus, actualVideoMedia.status());
        Assertions.assertTrue(actualVideoMedia.encodedLocation().isBlank());
    }

    @Test
    @DisplayName("Does not persist a status update for an unmatched resource")
    public void givenCommandForTrailer_whenIsInvalid_shouldDoNothing() {
        // given
        final var expectedStatus = MediaStatus.COMPLETED;
        final var expectedFolder = "encoded_media";
        final var expectedFilename = "filename.mp4";
        final var expectedType = VideoMediaType.TRAILER;
        final var expectedMedia = Fixture.Videos.audioVideo(expectedType);

        final var aVideo = Fixture.Videos.systemDesign()
                .updateTrailerMedia(expectedMedia);

        final var expectedId = aVideo.getId();

        when(videoGateway.findById(any()))
                .thenReturn(Optional.of(aVideo));

        final var aCmd = UpdateMediaStatusCommand.with(
                expectedStatus,
                expectedId.getValue(),
                "randomId",
                expectedFolder,
                expectedFilename
        );

        // when
        this.useCase.execute(aCmd);

        // then
        verify(videoGateway, times(0)).update(any());
    }
}
